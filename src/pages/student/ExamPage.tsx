// Trang làm bài: đếm giờ + khóa chống gian lận; render bài Viết (essay) hoặc
// trắc nghiệm (single/multi/tfng/fill); nộp qua rpc_submit (chấm ở server).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { getServerNow, getTest, submitExam } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useCountdownTimer } from "../../lib/useCountdownTimer";
import { loadStudentIdentity } from "../../lib/studentSession";
import { MAX_ALLOWED_VIOLATIONS, useAntiCheat } from "../../lib/antiCheat";
import { isAnswered, formatError, countWords } from "../../lib/utils";
import { ErrorBox, Spinner } from "../../components/common";
import { ExamBar, ExamSubmitPanel } from "../../components/ExamLayout";
import ExamAudioBar from "../../components/ExamAudioBar";
import QuestionNavigator from "../../components/QuestionNavigator";
import type { AnswerMap, PublicQuestion, PublicTest } from "../../lib/types";

const TFNG_OPTIONS: { value: string; label: string }[] = [
  { value: "true", label: "TRUE / YES" },
  { value: "false", label: "FALSE / NO" },
  { value: "notgiven", label: "NOT GIVEN" },
];

export default function ExamPage() {
  const { testId = "" } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const savedIdentity = loadStudentIdentity();
  const routeMeta = (loc.state ?? {}) as {
    name?: string;
    email?: string;
    studentCode?: string | null;
    studentMode?: string;
  };
  const meta = useMemo(
    () => ({
      name: routeMeta.name ?? savedIdentity?.name,
      email: routeMeta.email ?? savedIdentity?.email,
      studentCode: routeMeta.studentCode ?? savedIdentity?.code ?? null,
      studentMode: routeMeta.studentMode ?? savedIdentity?.mode,
    }),
    [routeMeta.name, routeMeta.email, routeMeta.studentCode, routeMeta.studentMode, savedIdentity],
  );

  const data = useAsync<PublicTest>(() => getTest(testId), [testId]);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [essay, setEssay] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lockedByViolations, setLockedByViolations] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const startedAtRef = useRef<string>("");
  const submittingRef = useRef(false);
  // Điều hướng theo câu (chế độ Nghe): câu đang xem + câu đánh dấu xem lại.
  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());
  const questionRefs = useRef<(HTMLDivElement | null)[]>([]);

  const jumpToQuestion = useCallback((i: number) => {
    setCurrent(i);
    questionRefs.current[i]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const toggleFlag = useCallback((i: number) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }, []);

  const ac = useAntiCheat(started && !submitting && !lockedByViolations);
  const isWriting = data.data?.topic.skill === "writing";
  const wordCount = useMemo(() => countWords(essay), [essay]);

  const doSubmit = useCallback(
    async (reason: "manual" | "timeout" | "violations") => {
      if (submittingRef.current) return;
      if (reason === "manual" && data.data) {
        const missing = isWriting ? 0 : data.data.questions.filter((q) => !isAnswered(answers[q.id])).length;
        if (missing > 0 && !confirm(`Bạn còn ${missing} câu chưa trả lời. Vẫn nộp bài?`)) return;
        if (
          isWriting &&
          data.data.test.min_words > 0 &&
          wordCount < data.data.test.min_words &&
          !confirm(`Bài chưa đủ ${data.data.test.min_words} từ. Vẫn nộp bài?`)
        )
          return;
      }
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitErr(null);
      try {
        const res = await submitExam({
          testId,
          name: meta.name ?? "",
          email: meta.email ?? "",
          answers,
          violations: ac.violations,
          log: ac.log,
          startedAt: startedAtRef.current,
          essay: isWriting ? essay : null,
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
    [data.data, isWriting, answers, wordCount, testId, meta, ac.violations, ac.log, essay, nav],
  );

  const timer = useCountdownTimer(() => void doSubmit("timeout"));
  const secondsLeft = timer.secondsLeft;

  useEffect(() => {
    if (!meta.name || !meta.email || meta.studentMode !== "student" || !meta.studentCode) nav("/", { replace: true });
  }, [meta.name, meta.email, meta.studentCode, meta.studentMode, nav]);

  useEffect(() => {
    if (started && !lockedByViolations && ac.violations >= MAX_ALLOWED_VIOLATIONS) {
      setLockedByViolations(true);
      void doSubmit("violations");
    }
  }, [started, lockedByViolations, ac.violations, doSubmit]);

  // Câu đang xem = câu gần giữa màn hình nhất, để dãy số dưới đáy bám theo.
  const questionCount = data.data?.questions.length ?? 0;
  useEffect(() => {
    if (!started || questionCount === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const idx = Number((visible.target as HTMLElement).dataset.qIndex);
        if (Number.isFinite(idx)) setCurrent(idx);
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    questionRefs.current.slice(0, questionCount).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [started, questionCount]);

  if (data.loading)
    return (
      <div className="wrap">
        <Spinner />
      </div>
    );
  if (data.error)
    return (
      <div className="wrap">
        <ErrorBox msg={data.error} />
      </div>
    );
  if (!data.data) return null;

  const { test, topic, passages, questions } = data.data;
  const answeredCount = questions.filter((q) => isAnswered(answers[q.id])).length;
  const locked = submitting || lockedByViolations;
  const isListening = topic.skill === "listening";
  const audioPassage = passages.find((p) => p.kind === "audio" && p.media_url);
  // Layout kiểu phòng thi Nghe: thanh audio trên, dãy số câu dưới.
  const examAudioLayout = isListening && Boolean(audioPassage) && !isWriting;
  const answeredFlags = questions.map((q) => isAnswered(answers[q.id]));

  // Màn hướng dẫn + bắt đầu (cần cử chỉ người dùng để vào fullscreen).
  if (!started) {
    return (
      <div className="wrap exam-start-wrap">
        <div className="card exam-start-card">
          <span className="eyebrow dark">Ready check</span>
          <h1>
            {topic.name} — Đề {test.version_label}
          </h1>
          {test.title && <p className="muted">{test.title}</p>}
          <div className="exam-start-meta">
            <span>
              <b>{test.time_limit_min}′</b> thời gian
            </span>
            <span>
              <b>{isWriting ? test.min_words || 0 : questions.length}</b> {isWriting ? "từ tối thiểu" : "câu hỏi"}
            </span>
            <span>
              <b>{MAX_ALLOWED_VIOLATIONS}</b> lần vi phạm tối đa
            </span>
          </div>
          <ul className="steps exam-start-steps">
            <li>
              Bài thi chạy ở chế độ <strong>toàn màn hình</strong>. Rời tab, thoát fullscreen, sao chép/dán đều bị{" "}
              <strong>ghi nhận vi phạm</strong>.
            </li>
            {!ac.fullscreenSupported && (
              <li>Thiết bị này không hỗ trợ toàn màn hình; bài vẫn chạy và hệ thống ghi nhận rời tab/mất focus.</li>
            )}
            <li>
              Nếu vi phạm <strong>từ {MAX_ALLOWED_VIOLATIONS} lần</strong>, hệ thống sẽ <strong>dừng bài ngay</strong>.
            </li>
            <li>
              Hết giờ hệ thống <strong>tự nộp</strong>.
            </li>
          </ul>
          <button
            className="btn primary big exam-start-button"
            onClick={async () => {
              await ac.enterFullscreen();
              startedAtRef.current = await getServerNow();
              timer.start(test.time_limit_min * 60);
              setStarted(true);
            }}
          >
            Bắt đầu làm bài
          </button>
        </div>
      </div>
    );
  }

  if (examAudioLayout && audioPassage?.media_url) {
    return (
      <div className="exam-audio-shell">
        <ExamAudioBar
          src={audioPassage.media_url}
          playOnce={Boolean(test.audio_play_once)}
          storageKey={`${test.id}:${audioPassage.id}`}
          autoStart={Boolean(test.audio_play_once)}
          secondsLeft={secondsLeft}
        />
        {ac.warning && <div className="warn-banner">{ac.warning}</div>}

        <div className="exam-audio-body">
          {passages
            .filter((p) => p.kind === "reading" && (p.body || p.media_url))
            .map((p) => (
              <div className="card passage exam-material-card" key={p.id}>
                {p.body && <div className="passage-body">{p.body}</div>}
                {p.media_url && <img src={p.media_url} alt="" style={{ maxWidth: "100%" }} />}
              </div>
            ))}

          {questions.map((q, i) => (
            <div
              key={q.id}
              data-q-index={i}
              ref={(el) => {
                questionRefs.current[i] = el;
              }}
            >
              <QuestionView
                index={i + 1}
                q={q}
                value={answers[q.id]}
                disabled={locked}
                onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
              />
            </div>
          ))}

          {submitErr && <ErrorBox msg={submitErr} />}
        </div>

        <QuestionNavigator
          total={questions.length}
          answered={answeredFlags}
          flagged={flagged}
          current={current}
          label={`${topic.name} · Đề ${test.version_label}${
            ac.violations > 0 ? ` · vi phạm ${ac.violations}/${MAX_ALLOWED_VIOLATIONS}` : ""
          }`}
          submitting={submitting}
          onJump={jumpToQuestion}
          onToggleFlag={toggleFlag}
          onSubmit={() => doSubmit("manual")}
        />
      </div>
    );
  }

  return (
    <div className="wrap exam">
      <ExamBar
        title={
          <>
            <strong>{topic.name}</strong> · Đề {test.version_label}
            <span className="muted"> — {meta.name}</span>
          </>
        }
        secondsLeft={secondsLeft}
        violations={ac.violations}
        maxViolations={MAX_ALLOWED_VIOLATIONS}
        warning={ac.warning}
        progressItems={[
          isWriting ? (
            <>
              <strong>{wordCount}</strong>
              {test.min_words ? `/${test.min_words}` : ""} từ
            </>
          ) : (
            <>
              <strong>{answeredCount}</strong>/{questions.length} câu đã làm
            </>
          ),
          <>{passages.length} tư liệu</>,
          <>
            {ac.violations}/{MAX_ALLOWED_VIOLATIONS} vi phạm
          </>,
        ]}
      />

      {/* Tư liệu: đoạn đọc / audio */}
      {passages.map((p) => (
        <div className="card passage exam-material-card" key={p.id}>
          {p.kind === "audio" && p.media_url && (
            <audio
              controls
              controlsList="nodownload"
              preload="metadata"
              src={p.media_url}
              style={{ width: "100%" }}
              onContextMenu={(e) => e.preventDefault()}
            />
          )}
          {p.kind === "reading" && p.body && <div className="passage-body">{p.body}</div>}
          {p.media_url && p.kind === "reading" && <img src={p.media_url} alt="" style={{ maxWidth: "100%" }} />}
        </div>
      ))}

      {/* Bài Viết */}
      {isWriting && (
        <div className="card exam-workspace-card">
          <h3>Bài viết</h3>
          <textarea
            className="essay"
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            readOnly={locked}
            placeholder="Viết bài của bạn ở đây…"
            rows={16}
          />
          <div className="muted wc">
            Số từ: <strong>{wordCount}</strong>
            {test.min_words ? ` / tối thiểu ${test.min_words}` : ""}
          </div>
        </div>
      )}

      {/* Trắc nghiệm */}
      {questions.map((q, i) => (
        <QuestionView
          key={q.id}
          index={i + 1}
          q={q}
          value={answers[q.id]}
          disabled={locked}
          onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
        />
      ))}

      {submitErr && <ErrorBox msg={submitErr} />}
      {isWriting && test.min_words > 0 && wordCount < test.min_words && (
        <p className="warn-text">Bài chưa đạt tối thiểu {test.min_words} từ — vẫn có thể nộp nhưng nên viết thêm.</p>
      )}
      <ExamSubmitPanel
        meta={
          isWriting ? (
            <>
              Số từ hiện tại: {wordCount}
              {test.min_words ? `/${test.min_words}` : ""}.
            </>
          ) : (
            <>
              Đã làm {answeredCount}/{questions.length} câu.
            </>
          )
        }
        submitting={submitting}
        onSubmit={() => doSubmit("manual")}
      />
    </div>
  );
}

export function QuestionView({
  index,
  q,
  value,
  onChange,
  disabled = false,
}: {
  index: number;
  q: PublicQuestion;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="card question exam-question-card">
      <div className="q-prompt">
        <span className="q-no">{index}.</span> {q.prompt}
      </div>

      {q.qtype === "single" && (
        <div className="options">
          {q.options.map((o) => (
            <label className="opt" key={o}>
              <input type="radio" name={q.id} checked={value === o} disabled={disabled} onChange={() => onChange(o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      )}

      {q.qtype === "multi" && (
        <div className="options">
          {q.options.map((o) => {
            const arr = Array.isArray(value) ? value : [];
            const checked = arr.includes(o);
            return (
              <label className="opt" key={o}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(checked ? arr.filter((x) => x !== o) : [...arr, o])}
                />
                <span>{o}</span>
              </label>
            );
          })}
        </div>
      )}

      {q.qtype === "tfng" && (
        <div className="options">
          {TFNG_OPTIONS.map((o) => (
            <label className="opt" key={o.value}>
              <input
                type="radio"
                name={q.id}
                checked={value === o.value}
                disabled={disabled}
                onChange={() => onChange(o.value)}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}

      {q.qtype === "fill" && (
        <input
          className="fill"
          value={typeof value === "string" ? value : ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Nhập câu trả lời…"
        />
      )}
    </div>
  );
}
