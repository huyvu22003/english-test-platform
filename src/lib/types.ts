// Kiểu dữ liệu dùng chung — phản ánh các bảng trong supabase/schema.sql.
// Giữ tối giản, chỉ những trường app dùng.

export type Skill = "writing" | "reading" | "listening" | "use_of_english" | "speaking";
export type QType = "single" | "multi" | "tfng" | "fill";
export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type AdminRole = "owner" | "admin" | "teacher" | "grader" | "content_editor";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: AdminRole;
  active?: boolean | null;
  created_at?: string;
}

export interface AcademyCourse {
  id: string;
  title: string;
  description: string;
  department: string;
  cover_url: string | null;
  active: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademyLevel {
  id: string;
  course_id: string;
  title: string;
  code: string;
  description: string;
  outcome: string;
  session_count: number;
  active: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademyUnit {
  id: string;
  level_id: string;
  title: string;
  code: string;
  description: string;
  active: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademyObjectives {
  outcome?: string;
  lesson?: string;
  language?: string;
  skills?: string;
  pronunciation?: string;
}

export interface AcademyLesson {
  id: string;
  course_id: string;
  title: string;
  summary: string;
  content: string;
  video_url: string | null;
  resource_url: string | null;
  level_id: string | null;
  unit_id: string | null;
  lesson_type: "lesson" | "review" | "cambridge" | "midterm" | "test";
  session_no: number | null;
  references_text: string;
  objectives: AcademyObjectives;
  homework: string;
  teacher_notes: string;
  slide_url: string | null;
  game_url: string | null;
  worksheet_url: string | null;
  duration_min: number;
  version_label: string;
  active: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademyData {
  courses: AcademyCourse[];
  levels: AcademyLevel[];
  units: AcademyUnit[];
  lessons: AcademyLesson[];
  completedLessonIds: string[];
  favoriteLessonIds: string[];
}

export interface Topic {
  id: string;
  name: string;
  skill: Skill;
  category?: "regular" | "intensive_2026" | "placement" | null;
  active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface Test {
  id: string;
  topic_id: string;
  version_label: string;
  title: string | null;
  prompt: string | null; // đề bài Task 2 (writing)
  purpose: "placement" | "progress" | "exit";
  pass_threshold: number; // ngưỡng đạt mỗi mức (placement)
  time_limit_min: number;
  min_words: number;
  active: boolean;
  audio_play_once?: boolean; // chế độ thi: audio chỉ phát 1 lượt, không tua/nghe lại
  transfer_minutes?: number; // phút chuyển đáp án sau khi hết audio (IELTS: 10)
  created_at?: string;
}

// 1 câu transcript đã canh giờ — nền tảng cho highlight/tua/lặp theo câu.
export interface TranscriptCue {
  i: number;
  start: number; // giây
  end: number; // giây
  text: string;
}

export type AlignStatus = "pending" | "aligned" | "error";

export interface Passage {
  id: string;
  test_id: string;
  kind: "reading" | "audio" | "image";
  body: string | null;
  media_url: string | null;
  sort_order: number;
  // Listening Lab (Phase 1)
  transcript_raw?: string | null;
  transcript_cues?: TranscriptCue[] | null;
  duration_sec?: number | null;
  align_status?: AlignStatus | null;
  align_error?: string | null;
  aligned_at?: string | null;
}

// Câu hỏi phía ADMIN (có đáp án `correct`).
export interface Question {
  id: string;
  test_id: string;
  passage_id: string | null;
  sort_order: number;
  qtype: QType;
  prompt: string;
  options: string[];
  correct: string | string[]; // theo GIÁ TRỊ lựa chọn (xem schema)
  points: number;
  cefr_level: Cefr | null; // gắn mức cho placement
}

// Câu hỏi phía HỌC SINH (KHÔNG có `correct` — do rpc_get_test loại bỏ).
export interface PublicQuestion {
  id: string;
  passage_id: string | null;
  qtype: QType;
  prompt: string;
  options: string[];
  points: number;
  /** Giới hạn số từ cho câu điền ("NO MORE THAN TWO WORDS"). null = không kiểm tra. */
  max_words?: number | null;
  /** Số đáp án phải chọn cho câu multi ("Choose TWO letters"). null = không ràng buộc. */
  select_count?: number | null;
}

export interface PublicTest {
  test: Test;
  topic: { name: string; skill: Skill };
  passages: Passage[];
  questions: PublicQuestion[];
}

export interface ExamListItem {
  topic_id: string;
  topic_name: string;
  topic_category?: "regular" | "intensive_2026" | "placement" | null;
  skill: Skill;
  tests: {
    id: string;
    version_label: string;
    title: string | null;
    time_limit_min: number;
    min_words: number;
  }[];
}

export interface SubmitResult {
  submission_id: string;
  score: number;
  max_score: number;
  percent: number | null;
  band: number | null;
}

export interface WritingCorrection {
  id: string;
  original: string;
  corrected: string;
  note?: string;
  start?: number;
  end?: number;
}

// Bản nháp AI cho Writing (bot OpenClaw gợi ý; corrections chưa gắn id).
export interface WritingAiDraft {
  score_tr: number;
  score_cc: number;
  score_lr: number;
  score_gra: number;
  feedback: string | null;
  corrections: { original: string; corrected: string; note?: string }[] | null;
}

export interface Submission {
  id: string;
  test_id: string | null;
  session_id?: string | null;
  topic_name: string | null;
  student_name: string | null;
  student_email: string | null;
  answers: Record<string, unknown> | null;
  score: number | null;
  max_score: number | null;
  band: number | null;
  violations: number | null;
  violation_log: string | null;
  essay: string | null;
  started_at: string | null;
  submitted_at: string;
  // Phase A+B — chấm tay Writing
  status: "submitted" | "assigned" | "in_review" | "graded" | "pending_ai";
  student_id: string | null;
  assigned_to?: string | null;
  score_tr: number | null;
  score_cc: number | null;
  score_lr: number | null;
  score_gra: number | null;
  overall_band: number | null;
  cefr: string | null;
  feedback: string | null;
  writing_corrections?: WritingCorrection[] | null;
  graded_at: string | null;
  // Speaking
  audio_path: string | null;
  audio_mime: string | null;
  audio_duration_sec: number | null;
  transcript: string | null;
  score_fc: number | null;
  score_pronunciation: number | null;
  ai_error?: string | null;
  ai_attempted_at?: string | null;
  // AI draft (Writing) — bot chấm nháp, GV duyệt mới graded
  ai_status?: "none" | "requested" | "pending" | "suggested" | "error" | null;
  ai_draft?: WritingAiDraft | null;
  ai_draft_at?: string | null;
  // Đề bài (join từ bảng tests) — hiện khi GV chấm. Có thể null nếu đề đã xóa.
  tests?: { prompt: string | null; title: string | null } | null;
}

// Đáp án học sinh: { [question_id]: chuỗi | mảng chuỗi }
export type AnswerMap = Record<string, string | string[]>;

// ---------- Phase A+B — đánh giá năng lực / Writing ----------
export interface WritingTopic {
  topic_id: string;
  topic_name: string;
  topic_category?: "regular" | "intensive_2026" | "placement" | null;
  num_prompts: number;
}

export interface PickedPrompt {
  test_id: string;
  prompt: string | null;
  title: string | null;
  time_limit_min: number;
  min_words: number;
  topic_name: string;
  passages: Passage[];
}

export interface ProgressItem {
  submission_id?: string;
  submitted_at: string;
  skill: Skill;
  student_name?: string | null;
  student_code?: string | null;
  class_name?: string | null;
  topic_name: string | null;
  test_title?: string | null;
  prompt?: string | null;
  essay?: string | null;
  feedback?: string | null;
  writing_corrections?: WritingCorrection[] | null;
  score?: number | null;
  max_score?: number | null;
  band?: number | null;
  overall_band: number | null;
  cefr: string | null;
  status: "submitted" | "graded" | "pending_ai";
  score_tr?: number | null;
  score_cc?: number | null;
  score_lr?: number | null;
  score_gra?: number | null;
  // Speaking
  score_fc?: number | null;
  score_pronunciation?: number | null;
  transcript?: string | null;
}

// Speaking topic/prompt (reuse WritingTopic shape for topics, PickedPrompt for prompt)
export interface SpeakingTopic {
  topic_id: string;
  topic_name: string;
  topic_category?: "regular" | "intensive_2026" | "placement" | null;
  num_prompts: number;
}

// 4 tiêu chí IELTS Writing
export interface WritingScores {
  tr: number; // Task Response
  cc: number; // Coherence & Cohesion
  lr: number; // Lexical Resource
  gra: number; // Grammatical Range & Accuracy
}

export interface Level {
  cefr: string;
  ielts_band: number | null;
  internal_name: string | null;
  sort_order: number;
}

// ---------- Phase C — Roster & chẩn đoán ----------
export interface ClassRow {
  id: string;
  name: string;
  created_at?: string;
}

export interface ClassTeacher {
  id: string;
  class_id: string;
  teacher_id: string;
  created_at?: string;
}

export interface Student {
  id: string;
  code: string | null;
  full_name: string;
  email: string | null;
  class_id: string | null;
  created_at?: string;
}

export interface StudentByCode {
  id: string;
  full_name: string;
  email: string | null;
  class_name: string | null;
}

// ---------- Phase D — Placement tự chấm ----------
export interface PlacementItem {
  topic_id: string;
  test_id: string;
  title: string;
  version_label?: string | null;
  topic_name?: string | null;
  topic_category?: "regular" | "intensive_2026" | "placement" | null;
  skill: Skill;
  time_limit_min: number;
  num_q: number;
}

export interface PlacementLevelStat {
  cefr: Cefr;
  total: number;
  correct: number;
  passed: boolean;
}

export interface PlacementResult {
  submission_id: string;
  cefr: Cefr | null; // null = chưa đạt A1
  detail: PlacementLevelStat[];
}

export interface PlacementSubmission extends Submission {
  result_detail?: PlacementLevelStat[] | null;
  tests?: {
    prompt: string | null;
    title: string | null;
    version_label?: string | null;
    purpose?: string | null;
    topics?: {
      name: string | null;
      skill: Skill | null;
      category?: "regular" | "intensive_2026" | "placement" | null;
    } | null;
  } | null;
}

// ---------- Phase F — Buổi thi / mã thi ----------
export interface ExamSession {
  id: string;
  name: string;
  test_id: string | null;
  class_id?: string | null;
  access_code: string | null;
  open_at: string | null;
  close_at: string | null;
  one_submission: boolean;
  max_violations: number;
  show_result: boolean;
  created_at?: string;
}

// Đề (kèm tên chủ đề + kỹ năng) để GV chọn khi tạo buổi thi.
export interface TestWithTopic {
  id: string;
  title: string | null;
  version_label: string;
  purpose: string;
  active?: boolean;
  topic_name: string;
  topic_category?: "regular" | "intensive_2026" | "placement" | null;
  skill: Skill;
}

export interface SessionByCode {
  status: "open" | "not_open" | "closed" | "no_test" | "class_mismatch";
  session_id?: string;
  name?: string;
  test_id?: string;
  skill?: Skill;
  class_id?: string | null;
  class_name?: string | null;
  one_submission?: boolean;
  max_violations?: number;
  open_at?: string;
  close_at?: string;
  server_now?: string;
}

export interface SessionSubmitResult {
  submission_id: string;
  skill: Skill;
  status: "submitted" | "graded";
  show_result: boolean;
  score?: number | null;
  max_score?: number | null;
  band?: number | null;
}

/** Bản nháp đề do bot AI bóc từ file, chờ giáo viên duyệt. */
export interface TestImportDraft {
  id: string;
  created_at: string;
  source_name: string | null;
  status: "suggested" | "applied" | "error" | "discarded";
  payload: unknown;
  error: string | null;
  applied_test_id: string | null;
  applied_at: string | null;
}
