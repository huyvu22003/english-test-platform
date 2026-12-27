// Soát đề do AI bóc ra, TRƯỚC khi nó thành đề thật.
//
// Bot chạy ngoài app nên không tin được đầu ra của nó: AI hay bịa đáp án không
// nằm trong các lựa chọn, đánh số nhảy cóc, hoặc để đáp án fill dài hơn giới hạn
// từ của chính câu đó. Edge Function chỉ chặn rác về hình dạng; chỗ này soát nội
// dung và nói rõ sai ở câu nào, để cô sửa ngay trên màn hình xem trước.
//
// Phân biệt rõ:
//   error — chặn, không cho tạo đề (sai thì đề chấm sai, hỏng cả buổi thi).
//   warn  — vẫn tạo được, nhưng nên nhìn lại.
import type { QType, Skill } from "./types";
import { countWords } from "./utils";

export type IssueLevel = "error" | "warn";

export interface DraftIssue {
  level: IssueLevel;
  /** 1-based, để khớp với số câu cô nhìn thấy. undefined = lỗi chung của đề. */
  question?: number;
  message: string;
}

export interface DraftPassage {
  kind: "reading" | "audio" | "image";
  body?: string | null;
  media_url?: string | null;
  duration_sec?: number | null;
}

export interface DraftQuestion {
  qtype: QType;
  prompt: string;
  options?: string[];
  correct: unknown;
  points?: number;
  max_words?: number | null;
  select_count?: number | null;
  /** Chỉ số trong mảng passages, để gắn câu vào tư liệu. */
  passage_index?: number | null;
}

export interface TestImportPayload {
  topic_name: string;
  skill: Skill | "speaking";
  test?: {
    version_label?: string;
    title?: string;
    time_limit_min?: number;
    transfer_minutes?: number;
    audio_play_once?: boolean;
  };
  passages?: DraftPassage[];
  questions: DraftQuestion[];
}

const QTYPES: QType[] = ["single", "multi", "tfng", "fill"];
const TFNG_VALUES = ["true", "false", "notgiven"];

function asList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x));
  if (v === null || v === undefined) return [];
  return [String(v)];
}

/** Đáp án tfng lưu là chuỗi JSON đơn, không phải mảng — giữ đúng dữ liệu đang có. */
export function normaliseCorrect(q: DraftQuestion): unknown {
  if (q.qtype === "tfng") {
    const v = Array.isArray(q.correct) ? q.correct[0] : q.correct;
    return String(v ?? "")
      .trim()
      .toLowerCase();
  }
  return asList(q.correct)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function validateDraft(payload: TestImportPayload | null | undefined): DraftIssue[] {
  const out: DraftIssue[] = [];
  if (!payload) return [{ level: "error", message: "Bản nháp rỗng." }];

  if (!payload.topic_name?.trim()) out.push({ level: "error", message: "Thiếu tên chủ đề." });

  const passages = payload.passages ?? [];
  passages.forEach((p, i) => {
    const at = `Tư liệu ${i + 1}`;
    if (p.kind === "reading" && !p.body?.trim()) {
      out.push({ level: "error", message: `${at}: bài đọc không có nội dung.` });
    }
    if ((p.kind === "audio" || p.kind === "image") && !p.media_url?.trim()) {
      // Bot không tải file lên được, nên thiếu link là chuyện thường — cô gắn sau.
      out.push({
        level: "warn",
        message: `${at}: chưa có link ${p.kind === "audio" ? "audio" : "ảnh"}, phải gắn tay sau khi tạo đề.`,
      });
    }
  });

  const questions = payload.questions ?? [];
  if (questions.length === 0) out.push({ level: "error", message: "Đề không có câu hỏi nào." });

  const seen = new Map<string, number>();

  questions.forEach((q, idx) => {
    const n = idx + 1;
    const add = (level: IssueLevel, message: string) => out.push({ level, question: n, message });

    if (!QTYPES.includes(q.qtype)) {
      add("error", `Loại câu "${String(q.qtype)}" không dùng được.`);
      return;
    }
    if (!q.prompt?.trim()) add("error", "Thiếu đề bài.");

    // Trùng đề bài thường là AI bóc lặp một câu hai lần.
    const key = (q.prompt ?? "").trim().toLowerCase();
    if (key) {
      const first = seen.get(key);
      if (first) add("warn", `Đề bài trùng với câu ${first} — kiểm tra xem có bị bóc lặp không.`);
      else seen.set(key, n);
    }

    if (q.passage_index !== null && q.passage_index !== undefined) {
      if (!Number.isInteger(q.passage_index) || q.passage_index < 0 || q.passage_index >= passages.length) {
        add("error", `Trỏ vào tư liệu số ${q.passage_index} nhưng đề chỉ có ${passages.length} tư liệu.`);
      }
    }

    if (q.points !== undefined && (typeof q.points !== "number" || q.points <= 0)) {
      add("error", "Điểm phải là số lớn hơn 0.");
    }

    const options = (q.options ?? []).map((o) => String(o).trim()).filter(Boolean);
    const correct = normaliseCorrect(q);

    if (q.qtype === "tfng") {
      if (!TFNG_VALUES.includes(correct as string)) {
        add("error", `Đáp án phải là true / false / notgiven, đang là "${String(correct)}".`);
      }
      return;
    }

    if (q.qtype === "fill") {
      const list = correct as string[];
      if (list.length === 0) add("error", "Chưa có đáp án.");
      if (q.max_words != null) {
        if (!Number.isInteger(q.max_words) || q.max_words < 1) {
          add("error", "Giới hạn số từ phải là số nguyên từ 1 trở lên.");
        } else {
          // Đáp án dài hơn giới hạn thì học viên không thể nào viết đúng được.
          const tooLong = list.filter((a) => countWords(a) > q.max_words!);
          if (tooLong.length) {
            add("error", `Đáp án "${tooLong[0]}" dài hơn giới hạn ${q.max_words} từ của chính câu này.`);
          }
        }
      }
      return;
    }

    // single / multi
    if (options.length < 2) add("error", "Câu trắc nghiệm cần ít nhất 2 lựa chọn.");
    const list = correct as string[];
    if (list.length === 0) {
      add("error", "Chưa có đáp án.");
    } else {
      const missing = list.filter((a) => !options.includes(a));
      if (missing.length) {
        add("error", `Đáp án "${missing[0]}" không nằm trong các lựa chọn — AI bịa đáp án.`);
      }
    }
    if (q.qtype === "single" && list.length > 1) {
      add("error", `Câu chọn một đáp án nhưng có ${list.length} đáp án đúng.`);
    }
    if (q.qtype === "multi") {
      if (list.length < 2) add("warn", "Câu chọn nhiều đáp án nhưng chỉ có 1 đáp án đúng.");
      if (q.select_count != null && q.select_count !== list.length) {
        add("error", `Bắt chọn ${q.select_count} đáp án nhưng đáp án đúng có ${list.length}.`);
      }
    }
  });

  return out;
}

export function countBy(issues: DraftIssue[], level: IssueLevel): number {
  return issues.filter((i) => i.level === level).length;
}
