// Phòng thi Nghe v2 (THỬ NGHIỆM — chưa thay bài thi hiện tại).
// Khác bản đang chạy ở 4 điểm, đều theo phiếu khảo sát của cô:
//   1. Mỗi section bấm Bắt đầu riêng, chạy liền mạch, không pause/tua.
//   2. Thời gian = tổng độ dài audio + số phút chuyển đáp án của đề.
//   3. Kiểm tra giới hạn số từ từng câu ("NO MORE THAN TWO WORDS").
//   4. Câu hỏi giữ đúng thứ tự 1..N, lựa chọn không bị xáo.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { getServerNow, getTestV2, submitExam } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useCountdownTimer } from "../../lib/useCountdownTimer";
import { loadStudentIdentity } from "../../lib/studentSession";
import { MAX_ALLOWED_VIOLATIONS, useAntiCheat } from "../../lib/antiCheat";
import { isAnswered, formatError, countWords, fmtTime } from "../../lib/utils";
import { ErrorBox, Spinner } from "../../components/common";
import QuestionNavigator from "../../components/QuestionNavigator";
import SectionAudioPlayer, { type SectionState } from "../../components/listening-v2/SectionAudioPlayer";
import MapFigure from "../../components/listening-v2/MapFigure";
import LetterChoice from "../../components/listening-v2/LetterChoice";
import ReadingPanel from "../../components/listening-v2/ReadingPanel";
import MultiChoice from "../../components/listening-v2/MultiChoice";
import { QuestionView } from "../student/ExamPage";
import type { AnswerMap, PublicTest } from "../../lib/types";

const DEFAULT_TRANSFER_MIN = 10;

// Câu label bản đồ: chọn 1 đáp án mà mọi lựa chọn là MỘT CHỮ CÁI (A, B, C…)
// hoặc số La Mã (i, ii, iii…). Nhận biết theo dữ liệu nên không phải thêm
// qtype mới — cách chấm giữ nguyên.
// Cố tình KHÔNG nhận chữ số: "12"/"20"/"25" là trắc nghiệm thường, không phải label.
const ROMAN = /^(i{1,3}|iv|vi{0,3}|ix|xi{0,2})$/i;
function isLetterPick(q: { qtype: string; options: string[] }): boolean {
  if (q.qtype !== "single" || q.options.length <= 2) return false;
  const opts = q.options.map((o) => o.trim());
  return opts.every((o) => /^[A-Za-z]$/.test(o)) || opts.every((o) => ROMAN.test(o));
}

export default function ListeningExamV2Page() {
  const { testId = "" } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const savedIdentity = loadStudentIdentity();
  const routeMeta = (loc.state ?? {}) as { name?: string; email?: string };
  const meta = useMemo(
    () => ({
      name: routeMeta.name ?? savedIdentity?.name ?? "",
      email: routeMeta.email ?? savedIdentity?.email ?? "",
    }),
    [routeMeta.name, routeMeta.email, savedIdentity],
  );

  const data = useAsync<PublicTest>(() => getTestV2(testId), [testId]);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [sectionIdx, setSectionIdx] = useState(0);
  const [sectionState, setSectionState] = useState<SectionState>("idle");
  // Điện thoại chỉ hiện một bên; màn rộng hiện cả hai nên state này không dùng tới.
  const [pane, setPane] = useState<"read" | "q">("read");
  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const startedAtRef = useRef("");
  const submittingRef = useRef(false);
  const questionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ac = useAntiCheat(started && !submitting);

  const sections = useMemo(
    () => (data.data?.passages ?? []).filter((p) => p.kind === "audio" && p.media_url),
    [data.data],
  );
  // Tư liệu đọc: đoạn văn, và ảnh KHÔNG gắn với nhóm câu nào (ảnh minh họa bài đọc).
  const readingPassages = useMemo(
    () => (data.data?.passages ?? []).filter((p) => p.kind === "reading" && (p.body || p.media_url)),
    [data.data],
  );
  // Không có audio mà có bài đọc -> phòng thi Đọc. Quyết theo dữ liệu, không theo tên route.
  const isReading = sections.length === 0 && readingPassages.length > 0;
  const questions = useMemo(() => data.data?.questions ?? [], [data.data]);

  // Tra nhanh ảnh sơ đồ theo tư liệu, để gắn vào đúng nhóm câu hỏi.
  const imageByPassage = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of data.data?.passages ?? []) {
      if (p.kind === "image" && p.media_url) m.set(p.id, p.media_url);
    }
    return m;
  }, [data.data]);

  // Câu vượt quá giới hạn số từ của chính nó.
  const overLimit = useMemo(
    () =>
      questions.filter((q) => {
        if (!q.max_words) return false;
        const v = answers[q.id];
        return typeof v === "string" && v.trim() && countWords(v) > q.max_words;
      }),
    [questions, answers],
  );

  const doSubmit = useCallback(
    async (reason: "manual" | "timeout" | "violations") => {
      if (submittingRef.current || !data.data) return;
      if (reason === "manual") {
        if (overLimit.length > 0) {
          const first = questions.findIndex((q) => q.id === overLimit[0].id);
          if (
            !confirm(
              `${overLimit.length} câu đang vượt quá số từ cho phép (câu ${first + 1}…). ` +
                `Những câu này sẽ bị tính sai. Vẫn nộp bài?`,
            )
          )
            return;
        }
        const missing = questions.filter((q) => !isAnswered(answers[q.id])).length;
        if (missing > 0 && !confirm(`Bạn còn ${missing} câu chưa trả lời. Vẫn nộp bài?`)) return;
      }
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitErr(null);
      try {
        const res = await submitExam({
          testId,
          name: meta.name,
          email: meta.email,
          answers,
          violations: ac.violations,
          log: ac.log,
          startedAt: startedAtRef.current,
        });
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        nav("/result", {
          state: {
            result: res,
            name: meta.name,
            topic: data.data?.topic.name,
            skill: data.data?.topic.skill,
            auto: reason !== "manual",
            stoppedForViolations: reason === "violations",
          },
          replace: true,
        });
      } catch (e) {
        setSubmitErr(formatError(e));
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [data.data, overLimit, questions, answers, testId, meta, ac.violations, ac.log, nav],
  );

  const timer = useCountdownTimer(() => void doSubmit("timeout"));
  const secondsLeft = timer.secondsLeft;

  useEffect(() => {
    if (started && ac.violations >= MAX_ALLOWED_VIOLATIONS) void doSubmit("violations");
  }, [started, ac.violations, doSubmit]);

  // Câu đang xem bám theo cuộn trang để dãy số dưới đáy sáng đúng.
  const qCount = questions.length;
  useEffect(() => {
    if (!started || qCount === 0) return;
    const ob = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!best) return;
        const i = Number((best.target as HTMLElement).dataset.qIndex);
        if (Number.isFinite(i)) setCurrent(i);
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    questionRefs.current.slice(0, qCount).forEach((el) => el && ob.observe(el));
    return () => ob.disconnect();
  }, [started, qCount]);

  const jumpTo = useCallback((i: number) => {
    setCurrent(i);
    questionRefs.current[i]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const toggleFlag = useCallback((i: number) => {
    setFlagged((prev) => {
      const n = new Set(prev);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }, []);

  if (data.loading)
    return (
      <div className="wrap">
        <Spinner label="Đang tải đề…" />
      </div>
    );
  if (data.error)
    return (
      <div className="wrap">
        <ErrorBox msg={data.error} />
      </div>
    );
  if (!data.data) return null;

  const { test, topic } = data.data;
  const transferMin = test.transfer_minutes ?? DEFAULT_TRANSFER_MIN;
  const audioSec = sections.reduce((s, p) => s + (p.duration_sec ?? 0), 0);
  // Có độ dài audio thì dùng audio + phút chuyển đáp án; không thì theo thời gian đề.
  const totalSeconds = !isReading && audioSec > 0 ? Math.round(audioSec) + transferMin * 60 : test.time_limit_min * 60;

  if (sections.length === 0 && !isReading) {
    return (
      <div className="wrap">
        <ErrorBox msg="Đề này chưa có tư liệu Audio hay bài đọc nào — chưa thi được." />
      </div>
    );
  }

  if (!started) {
    return (
      <div className="wrap exam-start-wrap">
        <div className="card exam-start-card">
          <span className="eyebrow dark">Phòng thi {isReading ? "Đọc" : "Nghe"} · bản thử nghiệm</span>
          <h1>
            {topic.name} — Đề {test.version_label}
          </h1>
          {test.title && <p className="muted">{test.title}</p>}
          <div className="exam-start-meta">
            <span>
              <b>{isReading ? readingPassages.length : sections.length}</b> {isReading ? "bài đọc" : "section"}
            </span>
            <span>
              <b>{questions.length}</b> câu hỏi
            </span>
            <span>
              <b>{Math.round(totalSeconds / 60)}′</b> tổng thời gian
            </span>
          </div>
          <ul className="steps exam-start-steps">
            {isReading ? (
              <>
                <li>
                  Màn rộng: bài đọc bên trái, câu hỏi bên phải. Điện thoại: bấm <strong>Bài đọc / Câu hỏi</strong> để
                  chuyển qua lại.
                </li>
                <li>Làm được bao nhiêu câu tùy ý, không bắt buộc theo thứ tự.</li>
              </>
            ) : (
              <>
                <li>
                  Mỗi section bấm <strong>Bắt đầu</strong> riêng. Audio chạy <strong>liền một mạch</strong> — không tạm
                  dừng, không tua, <strong>không nghe lại</strong>.
                </li>
                <li>Giữa các section được nghỉ để chuẩn bị; hết audio còn {transferMin} phút chuyển đáp án.</li>
              </>
            )}
            <li>
              Câu nào ghi giới hạn số từ thì viết quá sẽ <strong>bị tính sai</strong> — hệ thống báo ngay khi gõ.
            </li>
            <li>
              Bài chạy toàn màn hình. Vi phạm <strong>từ {MAX_ALLOWED_VIOLATIONS} lần</strong> sẽ dừng bài.
            </li>
          </ul>
          <button
            className="btn primary big exam-start-button"
            onClick={async () => {
              await ac.enterFullscreen();
              startedAtRef.current = await getServerNow();
              timer.start(totalSeconds);
              setStarted(true);
            }}
          >
            Vào phòng thi
          </button>
        </div>
      </div>
    );
  }

  const section = sections[sectionIdx];
  const isLastSection = sectionIdx >= sections.length - 1;
  const answeredFlags = questions.map((q) => isAnswered(answers[q.id]));

  return (
    <div className={isReading ? "exam-audio-shell v2-read-shell" : "exam-audio-shell"}>
      {isReading && (
        <div className="v2bar v2-readbar">
          <span className="v2-readbar-title">Phòng thi Đọc</span>
          <div className="v2-pane-toggle" role="tablist" aria-label="Chuyển giữa bài đọc và câu hỏi">
            <button
              type="button"
              role="tab"
              aria-selected={pane === "read"}
              className={pane === "read" ? "on" : ""}
              onClick={() => setPane("read")}
            >
              Bài đọc
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pane === "q"}
              className={pane === "q" ? "on" : ""}
              onClick={() => setPane("q")}
            >
              Câu hỏi
            </button>
          </div>
          <strong className="v2bar-time">{secondsLeft === null ? "--:--" : fmtTime(secondsLeft)}</strong>
        </div>
      )}
      {!isReading && section?.media_url && (
        <SectionAudioPlayer
          key={section.id}
          src={section.media_url}
          storageKey={`${test.id}:${section.id}`}
          index={sectionIdx}
          total={sections.length}
          secondsLeft={secondsLeft}
          onStateChange={setSectionState}
        />
      )}
      {ac.warning && <div className="warn-banner">{ac.warning}</div>}

      <div className={isReading ? `exam-audio-body v2-split pane-${pane}` : "exam-audio-body"}>
        {isReading && (
          <div className="v2-split-read">
            <ReadingPanel passages={readingPassages} />
          </div>
        )}
        <div className={isReading ? "v2-split-q" : "v2-split-q plain"}>
          {sectionState === "done" && !isLastSection && (
            <div className="v2-next">
              <p>Xong Section {sectionIdx + 1}. Kiểm tra lại đáp án, sẵn sàng thì sang section tiếp theo.</p>
              <button
                className="btn primary"
                onClick={() => {
                  setSectionIdx((i) => i + 1);
                  setSectionState("idle");
                }}
              >
                Sang Section {sectionIdx + 2} →
              </button>
            </div>
          )}

          {questions.map((q, i) => {
            const v = answers[q.id];
            const words = typeof v === "string" ? countWords(v) : 0;
            const over = Boolean(q.max_words && typeof v === "string" && v.trim() && words > q.max_words);
            // Ảnh sơ đồ hiện một lần, ngay trước câu đầu tiên của nhóm dùng nó.
            const figure =
              q.passage_id && questions.findIndex((x) => x.passage_id === q.passage_id) === i
                ? imageByPassage.get(q.passage_id)
                : undefined;
            const letters = isLetterPick(q);
            // "Choose TWO letters A-E": chọn đủ số đáp án thì khoá các ô còn lại.
            const capped = q.qtype === "multi" && Boolean(q.select_count);
            return (
              <div
                key={q.id}
                data-q-index={i}
                ref={(el) => {
                  questionRefs.current[i] = el;
                }}
                className={over ? "v2-q over" : "v2-q"}
              >
                {figure && <MapFigure src={figure} label={`Sơ đồ cho câu ${i + 1}`} />}
                {capped ? (
                  <div className="card question exam-question-card">
                    <div className="q-prompt">
                      <span className="q-no">{i + 1}.</span> {q.prompt}
                    </div>
                    <MultiChoice
                      options={q.options}
                      value={Array.isArray(v) ? v : []}
                      selectCount={q.select_count}
                      disabled={submitting}
                      onChange={(val) => setAnswers((a) => ({ ...a, [q.id]: val }))}
                    />
                  </div>
                ) : letters ? (
                  <div className="card question exam-question-card">
                    <div className="q-prompt">
                      <span className="q-no">{i + 1}.</span> {q.prompt}
                    </div>
                    <LetterChoice
                      name={q.id}
                      options={q.options}
                      value={typeof v === "string" ? v : undefined}
                      disabled={submitting}
                      onChange={(val) => setAnswers((a) => ({ ...a, [q.id]: val }))}
                    />
                  </div>
                ) : (
                  <QuestionView
                    index={i + 1}
                    q={q}
                    value={v}
                    disabled={submitting}
                    onChange={(val) => setAnswers((a) => ({ ...a, [q.id]: val }))}
                  />
                )}
                {q.max_words ? (
                  <p className={`v2-wordlimit ${over ? "over" : ""}`}>
                    {over
                      ? `Quá ${words - q.max_words} từ — tối đa ${q.max_words} từ, câu này sẽ bị tính sai.`
                      : `Tối đa ${q.max_words} từ${words ? ` · đang ${words} từ` : ""}.`}
                  </p>
                ) : null}
              </div>
            );
          })}

          {submitErr && <ErrorBox msg={submitErr} />}
        </div>
      </div>

      <QuestionNavigator
        total={questions.length}
        answered={answeredFlags}
        flagged={flagged}
        current={current}
        label={`${topic.name}${
          isReading ? "" : ` · Section ${sectionIdx + 1}/${sections.length}`
        }${overLimit.length ? ` · ${overLimit.length} câu quá số từ` : ""}`}
        submitting={submitting}
        onJump={jumpTo}
        onToggleFlag={toggleFlag}
        onSubmit={() => void doSubmit("manual")}
      />
    </div>
  );
}
