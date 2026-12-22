// Phiếu khảo sát chức năng — giáo viên mở trên điện thoại, điền xong bấm Lưu là
// vào thẳng Supabase. Không cần đăng nhập, không phải gửi file qua lại.
import { useCallback, useEffect, useMemo, useState } from "react";
import { submitSurvey } from "../../lib/api";
import { isConfigured } from "../../lib/supabase";
import { formatError } from "../../lib/utils";
import { ErrorBox } from "../../components/common";
import { SURVEY_KEY, SURVEY_SECTIONS, type SurveyField } from "../../lib/surveyContent";

type Answers = Record<string, string[]>;

const DRAFT_KEY = "khao-sat:listening-exam";

interface Draft {
  id?: string | null;
  who?: string;
  answers?: Answers;
}

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : {};
  } catch {
    return {};
  }
}

function writeDraft(d: Draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* chế độ riêng tư: bỏ qua, chỉ mất khả năng nhớ nháp */
  }
}

function buildMarkdown(who: string, answers: Answers): string {
  const lines = ["# Khảo sát chức năng thi Nghe", ""];
  lines.push(`- **Người trả lời:** ${who.trim() || "(chưa điền)"}`);
  lines.push(`- **Thời gian:** ${new Date().toLocaleString("vi-VN")}`);
  lines.push("");
  for (const sec of SURVEY_SECTIONS) {
    const block: string[] = [];
    for (const f of sec.fields) {
      const vals = (answers[f.id] ?? []).filter((v) => v.trim());
      if (!vals.length) continue;
      block.push(`**${f.ask}**`);
      vals.forEach((v) => block.push(`- ${v}`));
      block.push("");
    }
    if (block.length) {
      lines.push(`## ${sec.num}. ${sec.title}`, "");
      lines.push(...block);
    }
  }
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function SurveyPage() {
  const initial = useMemo(readDraft, []);
  const [who, setWho] = useState(initial.who ?? "");
  const [answers, setAnswers] = useState<Answers>(initial.answers ?? {});
  const [savedId, setSavedId] = useState<string | null>(initial.id ?? null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);

  useEffect(() => {
    writeDraft({ id: savedId, who, answers });
  }, [savedId, who, answers]);

  const setOne = useCallback((fieldId: string, label: string) => {
    setAnswers((a) => ({ ...a, [fieldId]: [label] }));
    setDoneAt(null);
  }, []);

  const toggleMany = useCallback((fieldId: string, label: string) => {
    setAnswers((a) => {
      const cur = a[fieldId] ?? [];
      const next = cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label];
      return { ...a, [fieldId]: next };
    });
    setDoneAt(null);
  }, []);

  const setText = useCallback((fieldId: string, value: string) => {
    setAnswers((a) => ({ ...a, [fieldId]: value ? [value] : [] }));
    setDoneAt(null);
  }, []);

  const answeredCount = SURVEY_SECTIONS.reduce(
    (n, s) => n + s.fields.filter((f) => (answers[f.id] ?? []).some((v) => v.trim())).length,
    0,
  );
  const totalFields = SURVEY_SECTIONS.reduce((n, s) => n + s.fields.length, 0);

  async function save() {
    setErr(null);
    if (answeredCount === 0) {
      setErr("Cô tick ít nhất một mục rồi hãy lưu giúp em.");
      return;
    }
    setSaving(true);
    try {
      const res = await submitSurvey({
        surveyKey: SURVEY_KEY,
        respondent: who,
        answers,
        markdown: buildMarkdown(who, answers),
        id: savedId,
      });
      setSavedId(res.id);
      setDoneAt(new Date().toLocaleString("vi-VN"));
    } catch (e) {
      setErr(formatError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main id="main" className="sv" tabIndex={-1}>
      <header className="sv-hero">
        <div className="sv-wrap">
          <span className="eyebrow">IELTS Ms. Trà My</span>
          <h1>Khảo sát chức năng thi Nghe</h1>
          <p className="sv-lede">Cô tick các ô đúng với cách cô muốn dạy và chấm.</p>
          <div className="sv-howto">
            <strong>Làm xong thì sao?</strong>
            <ol>
              <li>Tick hết các mục bên dưới</li>
              <li>
                Bấm nút <strong>Lưu câu trả lời</strong> màu cam ở đáy màn hình
              </li>
              <li>Xong — kết quả gửi thẳng về đội kỹ thuật, cô không phải làm gì thêm</li>
            </ol>
          </div>
          <div className="sv-legend">
            <span className="tag have">✓ App đã có sẵn</span>
            <span className="tag build">⚒ Cần phát triển thêm</span>
          </div>
        </div>
      </header>

      <div className="sv-wrap">
        {!isConfigured && <ErrorBox msg="Chưa cấu hình Supabase nên chưa lưu được." />}

        {SURVEY_SECTIONS.map((sec) => (
          <section className="sv-card" key={sec.num}>
            <h2>
              <span className="sv-num">{sec.num}</span>
              {sec.title}
            </h2>
            {sec.note && <p className="sv-note">{sec.note}</p>}
            {sec.fields.map((f) => (
              <FieldView
                key={f.id}
                field={f}
                value={answers[f.id] ?? []}
                onPickOne={(label) => setOne(f.id, label)}
                onToggle={(label) => toggleMany(f.id, label)}
                onText={(v) => setText(f.id, v)}
              />
            ))}
          </section>
        ))}

        <section className="sv-card">
          <h2>
            <span className="sv-num">09</span>Tên cô
          </h2>
          <div className="sv-field">
            <label className="sv-ask" htmlFor="who">
              Để biết ai trả lời
            </label>
            <input
              id="who"
              type="text"
              value={who}
              onChange={(e) => setWho(e.target.value)}
              placeholder="Ví dụ: cô Trà My"
            />
          </div>
        </section>

        {err && <ErrorBox msg={err} />}
      </div>

      <div className="sv-bar">
        <div className="sv-bar-row">
          <button className="btn primary sv-save" onClick={save} disabled={saving || !isConfigured}>
            {saving ? "Đang lưu…" : savedId ? "Lưu lại thay đổi" : "Lưu câu trả lời"}
          </button>
        </div>
        <p className={`sv-hint ${doneAt ? "ok" : ""}`}>
          {doneAt
            ? `Đã lưu lúc ${doneAt}. Cảm ơn cô! Cô sửa tiếp rồi bấm lưu lại cũng được.`
            : `Đã trả lời ${answeredCount}/${totalFields} mục. Trang tự nhớ phần cô đã điền.`}
        </p>
      </div>
    </main>
  );
}

function FieldView({
  field,
  value,
  onPickOne,
  onToggle,
  onText,
}: {
  field: SurveyField;
  value: string[];
  onPickOne: (label: string) => void;
  onToggle: (label: string) => void;
  onText: (v: string) => void;
}) {
  const textValue = value[0] ?? "";
  return (
    <div className="sv-field">
      <span className="sv-ask">{field.ask}</span>

      {field.kind === "text" && (
        <input type="text" value={textValue} onChange={(e) => onText(e.target.value)} placeholder={field.placeholder} />
      )}

      {field.kind === "longtext" && (
        <textarea rows={4} value={textValue} onChange={(e) => onText(e.target.value)} placeholder={field.placeholder} />
      )}

      {(field.kind === "one" || field.kind === "many") && (
        <div className="sv-opts">
          {(field.options ?? []).map((o) => {
            const checked = value.includes(o.label);
            return (
              <label className={`sv-opt ${checked ? "on" : ""}`} key={o.label}>
                <input
                  type={field.kind === "one" ? "radio" : "checkbox"}
                  name={field.id}
                  checked={checked}
                  onChange={() => (field.kind === "one" ? onPickOne(o.label) : onToggle(o.label))}
                />
                <span className="sv-opt-txt">
                  {o.label}
                  {o.note && (
                    <span className={`sv-sub ${o.tag ?? ""}`}>
                      {o.tag === "have" ? "✓ " : o.tag === "warn" ? "⚠ " : "⚒ "}
                      {o.note}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
