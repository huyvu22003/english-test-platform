import { describe, it, expect } from "vitest";
import { validateDraft, normaliseCorrect, countBy, type TestImportPayload } from "./importDraft";

function base(overrides: Partial<TestImportPayload> = {}): TestImportPayload {
  return {
    topic_name: "Đề AI",
    skill: "reading",
    passages: [{ kind: "reading", body: "Nội dung bài đọc." }],
    questions: [{ qtype: "fill", prompt: "Câu 1", correct: ["kerosene"], max_words: 2, passage_index: 0 }],
    ...overrides,
  };
}
const errs = (p: TestImportPayload) => validateDraft(p).filter((i) => i.level === "error");

describe("validateDraft", () => {
  it("đề hợp lệ thì không báo lỗi", () => {
    expect(errs(base())).toEqual([]);
  });

  it("bản nháp rỗng bị chặn", () => {
    expect(countBy(validateDraft(null), "error")).toBe(1);
  });

  it("chặn AI bịa đáp án không có trong lựa chọn", () => {
    const e = errs(
      base({
        questions: [{ qtype: "single", prompt: "Q", options: ["A", "B"], correct: ["C"] }],
      }),
    );
    expect(e).toHaveLength(1);
    expect(e[0].message).toContain("bịa đáp án");
    expect(e[0].question).toBe(1);
  });

  it("chặn đáp án fill dài hơn giới hạn từ của chính câu đó", () => {
    const e = errs(
      base({
        questions: [{ qtype: "fill", prompt: "Q", correct: ["a very long answer"], max_words: 2 }],
      }),
    );
    expect(e).toHaveLength(1);
    expect(e[0].message).toContain("dài hơn giới hạn 2 từ");
  });

  it("chặn select_count lệch với số đáp án đúng", () => {
    const e = errs(
      base({
        questions: [{ qtype: "multi", prompt: "Q", options: ["A", "B", "C"], correct: ["A", "B"], select_count: 3 }],
      }),
    );
    expect(e).toHaveLength(1);
    expect(e[0].message).toContain("Bắt chọn 3");
  });

  it("chặn câu chọn-một mà có nhiều đáp án đúng", () => {
    const e = errs(base({ questions: [{ qtype: "single", prompt: "Q", options: ["A", "B"], correct: ["A", "B"] }] }));
    expect(e.some((i) => i.message.includes("chọn một đáp án"))).toBe(true);
  });

  it("chặn tfng có đáp án lạ", () => {
    const e = errs(base({ questions: [{ qtype: "fill", prompt: "Q", correct: ["x"] }] }));
    expect(e).toEqual([]); // fill thì "x" hợp lệ
    const e2 = errs(base({ questions: [{ qtype: "tfng", prompt: "Q", correct: ["maybe"] }] }));
    expect(e2[0].message).toContain("true / false / notgiven");
  });

  it("nhận tfng viết hoa và dạng mảng", () => {
    expect(normaliseCorrect({ qtype: "tfng", prompt: "Q", correct: ["TRUE"] })).toBe("true");
    expect(normaliseCorrect({ qtype: "tfng", prompt: "Q", correct: "NotGiven" })).toBe("notgiven");
    expect(errs(base({ questions: [{ qtype: "tfng", prompt: "Q", correct: "FALSE" }] }))).toEqual([]);
  });

  it("chặn câu trỏ vào tư liệu không tồn tại", () => {
    const e = errs(base({ questions: [{ qtype: "fill", prompt: "Q", correct: ["a"], passage_index: 5 }] }));
    expect(e[0].message).toContain("chỉ có 1 tư liệu");
  });

  it("bài đọc rỗng bị chặn, còn thiếu link ảnh chỉ là cảnh báo", () => {
    const issues = validateDraft(
      base({
        passages: [
          { kind: "reading", body: "  " },
          { kind: "image", media_url: null },
        ],
      }),
    );
    expect(countBy(issues, "error")).toBe(1);
    expect(countBy(issues, "warn")).toBe(1);
  });

  it("cảnh báo khi AI bóc lặp cùng một câu", () => {
    const issues = validateDraft(
      base({
        questions: [
          { qtype: "fill", prompt: "Trùng nhau", correct: ["a"] },
          { qtype: "fill", prompt: "trùng NHAU  ", correct: ["b"] },
        ],
      }),
    );
    const w = issues.filter((i) => i.level === "warn");
    expect(w).toHaveLength(1);
    expect(w[0].question).toBe(2);
    expect(w[0].message).toContain("câu 1");
  });

  it("chặn loại câu lạ mà không đổ vỡ", () => {
    const e = errs(base({ questions: [{ qtype: "matching" as never, prompt: "Q", correct: ["a"] }] }));
    expect(e).toHaveLength(1);
    expect(e[0].message).toContain("không dùng được");
  });
});
