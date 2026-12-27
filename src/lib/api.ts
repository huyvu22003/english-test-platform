// Lớp truy cập dữ liệu: gói gọn mọi lời gọi Supabase (bảng + RPC) vào một chỗ
// để component không phải biết chi tiết. Đáp án học sinh luôn đi qua RPC.
import { supabase } from "./supabase";
import type {
  AcademyCourse,
  AcademyData,
  AcademyLevel,
  AcademyLesson,
  AcademyUnit,
  AnswerMap,
  ClassRow,
  ClassTeacher,
  ExamListItem,
  ExamSession,
  Level,
  Passage,
  PickedPrompt,
  PlacementItem,
  PlacementResult,
  PlacementSubmission,
  Profile,
  ProgressItem,
  PublicTest,
  Question,
  SessionByCode,
  SessionSubmitResult,
  Skill,
  SpeakingTopic,
  Student,
  StudentByCode,
  Submission,
  SubmitResult,
  Test,
  TestWithTopic,
  Topic,
  WritingCorrection,
  WritingScores,
  WritingTopic,
  TestImportDraft,
} from "./types";

// ---------- Internal Academy (chỉ tài khoản nội bộ đã đăng nhập) ----------
export async function getAcademyData(userId: string): Promise<AcademyData> {
  const [coursesRes, levelsRes, unitsRes, lessonsRes, progressRes, favoritesRes] = await Promise.all([
    db().from("academy_courses").select("*").order("sort_order").order("created_at"),
    db().from("academy_levels").select("*").order("sort_order").order("created_at"),
    db().from("academy_units").select("*").order("sort_order").order("created_at"),
    db().from("academy_lessons").select("*").order("sort_order").order("created_at"),
    db().from("academy_progress").select("lesson_id").eq("user_id", userId),
    db().from("academy_favorites").select("lesson_id").eq("user_id", userId),
  ]);
  return {
    courses: unwrap<AcademyCourse[]>(coursesRes) ?? [],
    levels: unwrap<AcademyLevel[]>(levelsRes) ?? [],
    units: unwrap<AcademyUnit[]>(unitsRes) ?? [],
    lessons: unwrap<AcademyLesson[]>(lessonsRes) ?? [],
    completedLessonIds: (unwrap<{ lesson_id: string }[]>(progressRes) ?? []).map((x) => x.lesson_id),
    favoriteLessonIds: (unwrap<{ lesson_id: string }[]>(favoritesRes) ?? []).map((x) => x.lesson_id),
  };
}

export async function saveAcademyLevel(
  input: Partial<AcademyLevel> & Pick<AcademyLevel, "course_id" | "title">,
  userId: string,
): Promise<AcademyLevel> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    course_id: input.course_id,
    title: input.title.trim(),
    code: input.code?.trim() ?? "",
    description: input.description?.trim() ?? "",
    outcome: input.outcome?.trim() ?? "",
    session_count: Math.max(0, Number(input.session_count ?? 0)),
    active: input.active ?? false,
    sort_order: Number(input.sort_order ?? 0),
    created_by: input.created_by ?? userId,
    updated_at: new Date().toISOString(),
  };
  return unwrap<AcademyLevel>(await db().from("academy_levels").upsert(payload).select("*").single());
}

export async function deleteAcademyLevel(id: string): Promise<void> {
  unwrap(await db().from("academy_levels").delete().eq("id", id));
}

export async function saveAcademyUnit(
  input: Partial<AcademyUnit> & Pick<AcademyUnit, "level_id" | "title">,
  userId: string,
): Promise<AcademyUnit> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    level_id: input.level_id,
    title: input.title.trim(),
    code: input.code?.trim() ?? "",
    description: input.description?.trim() ?? "",
    active: input.active ?? false,
    sort_order: Number(input.sort_order ?? 0),
    created_by: input.created_by ?? userId,
    updated_at: new Date().toISOString(),
  };
  return unwrap<AcademyUnit>(await db().from("academy_units").upsert(payload).select("*").single());
}

export async function deleteAcademyUnit(id: string): Promise<void> {
  unwrap(await db().from("academy_units").delete().eq("id", id));
}

export async function saveAcademyCourse(
  input: Partial<AcademyCourse> & Pick<AcademyCourse, "title" | "department">,
  userId: string,
): Promise<AcademyCourse> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    department: input.department.trim() || "academic",
    cover_url: input.cover_url?.trim() || null,
    active: input.active ?? false,
    sort_order: Number(input.sort_order ?? 0),
    created_by: input.created_by ?? userId,
    updated_at: new Date().toISOString(),
  };
  return unwrap<AcademyCourse>(await db().from("academy_courses").upsert(payload).select("*").single());
}

export async function deleteAcademyCourse(id: string): Promise<void> {
  unwrap(await db().from("academy_courses").delete().eq("id", id));
}

export async function saveAcademyLesson(
  input: Partial<AcademyLesson> & Pick<AcademyLesson, "course_id" | "title">,
  userId: string,
): Promise<AcademyLesson> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    course_id: input.course_id,
    title: input.title.trim(),
    summary: input.summary?.trim() ?? "",
    content: input.content?.trim() ?? "",
    video_url: input.video_url?.trim() || null,
    resource_url: input.resource_url?.trim() || null,
    level_id: input.level_id || null,
    unit_id: input.unit_id || null,
    lesson_type: input.lesson_type ?? "lesson",
    session_no: input.session_no == null ? null : Number(input.session_no),
    references_text: input.references_text?.trim() ?? "",
    objectives: input.objectives ?? {},
    homework: input.homework?.trim() ?? "",
    teacher_notes: input.teacher_notes?.trim() ?? "",
    slide_url: input.slide_url?.trim() || null,
    game_url: input.game_url?.trim() || null,
    worksheet_url: input.worksheet_url?.trim() || null,
    duration_min: Math.max(1, Number(input.duration_min ?? 5)),
    version_label: input.version_label?.trim() || "1.0",
    active: input.active ?? false,
    sort_order: Number(input.sort_order ?? 0),
    created_by: input.created_by ?? userId,
    updated_at: new Date().toISOString(),
  };
  return unwrap<AcademyLesson>(await db().from("academy_lessons").upsert(payload).select("*").single());
}

export async function deleteAcademyLesson(id: string): Promise<void> {
  unwrap(await db().from("academy_lessons").delete().eq("id", id));
}

export async function setAcademyLessonCompleted(userId: string, lessonId: string, completed: boolean): Promise<void> {
  if (completed) {
    unwrap(await db().from("academy_progress").upsert({ user_id: userId, lesson_id: lessonId }));
  } else {
    unwrap(await db().from("academy_progress").delete().eq("user_id", userId).eq("lesson_id", lessonId));
  }
}

export async function setAcademyLessonFavorite(userId: string, lessonId: string, favorite: boolean): Promise<void> {
  if (favorite) {
    unwrap(await db().from("academy_favorites").upsert({ user_id: userId, lesson_id: lessonId }));
  } else {
    unwrap(await db().from("academy_favorites").delete().eq("user_id", userId).eq("lesson_id", lessonId));
  }
}

// Trả client hoặc báo lỗi rõ ràng khi chưa cấu hình .env (tránh crash khó hiểu).
function db() {
  if (!supabase) {
    throw new Error("Chưa cấu hình Supabase — điền .env theo docs/SETUP.md.");
  }
  return supabase;
}

// Lấy data hoặc ném lỗi. `data` để `unknown` để TypeScript không suy luận T sai
// từ kiểu phản hồi Supabase (client không gắn Database generic).
function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---------- Học sinh (anon, qua RPC — không lộ đáp án) ----------
export async function listExams(): Promise<ExamListItem[]> {
  const res = await db().rpc("rpc_list_exams");
  return (unwrap(res) ?? []) as ExamListItem[];
}

export async function getTest(testId: string): Promise<PublicTest> {
  const res = await db().rpc("rpc_get_test", { p_test_id: testId });
  const data = unwrap(res) as PublicTest;
  if (!data || !data.test) throw new Error("Không tìm thấy đề (hoặc đề đã bị khóa).");
  return data;
}

export async function getServerNow(): Promise<string> {
  try {
    const res = await db().rpc("rpc_server_now");
    const data = unwrap(res) as string | null;
    if (data) return data;
  } catch (e) {
    console.warn("Falling back to device time because server time is unavailable.", e);
  }
  return new Date().toISOString();
}

export async function submitExam(args: {
  testId: string;
  name: string;
  email: string;
  answers: AnswerMap;
  violations: number;
  log: string;
  startedAt: string;
  essay?: string | null;
}): Promise<SubmitResult> {
  const res = await db().rpc("rpc_submit", {
    p_test_id: args.testId,
    p_name: args.name,
    p_email: args.email,
    p_answers: args.answers,
    p_violations: args.violations,
    p_log: args.log,
    p_started_at: args.startedAt,
    p_essay: args.essay ?? null,
  });
  return unwrap(res) as SubmitResult;
}

// ---------- Phase A+B: Writing (học sinh, anon) ----------
export async function listWritingTopics(): Promise<WritingTopic[]> {
  const res = await db().rpc("rpc_list_writing_topics");
  return (unwrap(res) ?? []) as WritingTopic[];
}

export async function pickPrompt(topicId: string, testId?: string | null): Promise<PickedPrompt> {
  if (testId) {
    const picked = await getTest(testId);
    if (picked.topic.skill !== "writing") throw new Error("Đề đã chọn không phải đề Writing.");
    if (picked.test.topic_id !== topicId) throw new Error("Đề đã chọn không thuộc chủ đề này.");
    return {
      test_id: picked.test.id,
      prompt: picked.test.prompt,
      title: picked.test.title,
      time_limit_min: picked.test.time_limit_min,
      min_words: picked.test.min_words,
      topic_name: picked.topic.name,
      passages: picked.passages ?? [],
    };
  }

  const res = await db().rpc("rpc_pick_prompt", { p_topic_id: topicId });
  const data = unwrap(res) as (PickedPrompt & { passages?: Passage[] }) | null;
  if (!data) throw new Error("Chủ đề này chưa có đề nào đang mở.");
  return { ...data, passages: data.passages ?? [] };
}

export async function submitWriting(args: {
  testId: string;
  name: string;
  email: string;
  essay: string;
  violations: number;
  log: string;
  startedAt: string;
}): Promise<{ submission_id: string }> {
  const res = await db().rpc("rpc_submit_writing", {
    p_test_id: args.testId,
    p_name: args.name,
    p_email: args.email,
    p_essay: args.essay,
    p_violations: args.violations,
    p_log: args.log,
    p_started_at: args.startedAt,
  });
  return unwrap(res) as { submission_id: string };
}

// ---------- Speaking (học sinh, anon) ----------
export async function listSpeakingTopics(): Promise<SpeakingTopic[]> {
  const res = await db().rpc("rpc_list_speaking_topics");
  return (unwrap(res) ?? []) as SpeakingTopic[];
}

export async function pickSpeakingPrompt(topicId: string, testId?: string | null): Promise<PickedPrompt> {
  if (testId) {
    const picked = await getTest(testId);
    if (picked.topic.skill !== "speaking") throw new Error("Đề đã chọn không phải đề Speaking.");
    if (picked.test.topic_id !== topicId) throw new Error("Đề đã chọn không thuộc chủ đề này.");
    return {
      test_id: picked.test.id,
      prompt: picked.test.prompt,
      title: picked.test.title,
      time_limit_min: picked.test.time_limit_min,
      min_words: picked.test.min_words,
      topic_name: picked.topic.name,
      passages: picked.passages ?? [],
    };
  }

  const res = await db().rpc("rpc_pick_speaking_prompt", { p_topic_id: topicId });
  const data = unwrap(res) as (PickedPrompt & { passages?: Passage[] }) | null;
  if (!data) throw new Error("Chủ đề này chưa có đề Speaking nào đang mở.");
  return { ...data, passages: data.passages ?? [] };
}

export async function getSpeakingUploadUrl(
  mime: string,
  size: number,
): Promise<{ path: string; signed_url: string; token: string }> {
  const res = await db().functions.invoke("create-speaking-upload", {
    body: { mime, size },
  });
  if (res.error) throw new Error(res.error.message);
  const data = res.data as { path?: string; signed_url?: string; token?: string; error?: string } | null;
  if (data?.error) throw new Error(data.error);
  if (!data?.path || !data?.signed_url) throw new Error("Không nhận được URL upload.");
  return { path: data.path, signed_url: data.signed_url, token: data.token ?? "" };
}

export async function submitSpeaking(args: {
  testId: string;
  name: string;
  email: string;
  audioPath: string;
  audioMime: string;
  audioDurationSec: number;
  violations: number;
  log: string;
  startedAt: string;
}): Promise<{ submission_id: string }> {
  const res = await db().rpc("rpc_submit_speaking", {
    p_test_id: args.testId,
    p_name: args.name,
    p_email: args.email,
    p_audio_path: args.audioPath,
    p_audio_mime: args.audioMime,
    p_audio_duration_sec: args.audioDurationSec,
    p_violations: args.violations,
    p_log: args.log,
    p_started_at: args.startedAt,
  });
  return unwrap(res) as { submission_id: string };
}

// Giáo viên (authenticated) tạo signed READ URL ngắn hạn để nghe lại audio Speaking.
// Bucket 'speaking' private + policy "speaking teacher read" cho authenticated ->
// GV đã đăng nhập tạo được URL client-side; học sinh (anon) thì không.
export async function getSpeakingSignedUrl(audioPath: string, expiresInSec = 600): Promise<string> {
  const { data, error } = await db().storage.from("speaking").createSignedUrl(audioPath, expiresInSec);
  if (error) throw new Error(error.message);
  if (!data?.signedUrl) throw new Error("Không tạo được đường dẫn nghe audio.");
  return data.signedUrl;
}

export async function getProgress(args: { email?: string; name?: string; code?: string }): Promise<ProgressItem[]> {
  const res = await db().rpc("rpc_get_progress", {
    p_email: args.email?.trim() || null,
    p_name: args.name?.trim() || null,
    p_code: args.code?.trim() || null,
  });
  return (unwrap(res) ?? []) as ProgressItem[];
}

export async function listLevels(): Promise<Level[]> {
  return unwrap(await db().from("levels").select("*").order("sort_order"));
}

// Quy đổi band -> CEFR (khớp hàm etp_band_to_cefr trong schema).
export function bandToCefr(band: number): string {
  if (band >= 8.0) return "C2";
  if (band >= 7.0) return "C1";
  if (band >= 6.0) return "B2";
  if (band >= 5.0) return "B1";
  if (band >= 4.0) return "A2";
  return "A1";
}

// Chấm tay bài Viết: 4 tiêu chí -> overall (trung bình, làm tròn 0.5) + CEFR.
export async function gradeWriting(
  id: string,
  s: WritingScores,
  feedback: string,
  corrections: WritingCorrection[] = [],
  graderId?: string,
): Promise<void> {
  const overall = Math.round(((s.tr + s.cc + s.lr + s.gra) / 4) * 2) / 2;
  const { error } = await db()
    .from("submissions")
    .update({
      score_tr: s.tr,
      score_cc: s.cc,
      score_lr: s.lr,
      score_gra: s.gra,
      overall_band: overall,
      cefr: bandToCefr(overall),
      feedback,
      writing_corrections: corrections,
      status: "graded",
      graded_at: new Date().toISOString(),
      graded_by: graderId ?? null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

// Đưa bài Writing vào lại hàng đợi AI. AI chỉ tạo draft mới; điểm chính thức
// vẫn giữ nguyên cho tới khi giáo viên kiểm tra và lưu.
export async function requestWritingAiRegrade(id: string): Promise<void> {
  const { error } = await db().rpc("rpc_request_writing_ai_regrade", { p_submission_id: id });
  if (error) throw new Error(error.message);
}

// ---------- Phase D: Placement tự chấm (anon) ----------
export async function listPlacements(): Promise<PlacementItem[]> {
  const res = await db().rpc("rpc_list_placements");
  return (unwrap(res) ?? []) as PlacementItem[];
}

export async function submitPlacement(args: {
  testId: string;
  name: string;
  email: string;
  answers: AnswerMap;
  violations: number;
  log: string;
  startedAt: string;
}): Promise<PlacementResult> {
  const res = await db().rpc("rpc_submit_placement", {
    p_test_id: args.testId,
    p_name: args.name,
    p_email: args.email,
    p_answers: args.answers,
    p_violations: args.violations,
    p_log: args.log,
    p_started_at: args.startedAt,
  });
  return unwrap(res) as PlacementResult;
}

export async function listPlacementSubmissions(): Promise<PlacementSubmission[]> {
  const rows = unwrap<PlacementSubmission[]>(
    await db()
      .from("submissions")
      .select("*, tests(prompt,title,version_label,purpose,topics(name,skill,category))")
      .order("submitted_at", { ascending: false }),
  );
  return rows;
}

// ---------- Phase F: buổi thi / mã thi ----------
export async function sessionByCode(code: string, email?: string): Promise<SessionByCode | null> {
  if (email?.trim()) {
    const checked = await db().rpc("rpc_session_by_code_for_student", {
      p_code: code,
      p_email: email.trim(),
    });
    if (!checked.error) return (checked.data ?? null) as SessionByCode | null;
    // DB production cũ chưa chạy migration giới hạn lớp: fallback để không làm vỡ phòng thi hiện tại.
    if (!/rpc_session_by_code_for_student|schema cache|Could not find/i.test(checked.error.message)) {
      throw new Error(checked.error.message);
    }
  }
  const res = await db().rpc("rpc_session_by_code", { p_code: code });
  return (unwrap(res) ?? null) as SessionByCode | null;
}

export async function submitSession(args: {
  sessionId: string;
  name: string;
  email: string;
  answers: AnswerMap;
  essay: string | null;
  violations: number;
  log: string;
  startedAt: string;
}): Promise<SessionSubmitResult> {
  const res = await db().rpc("rpc_submit_session", {
    p_session_id: args.sessionId,
    p_name: args.name,
    p_email: args.email,
    p_answers: args.answers,
    p_essay: args.essay,
    p_violations: args.violations,
    p_log: args.log,
    p_started_at: args.startedAt,
  });
  return unwrap(res) as SessionSubmitResult;
}

// Giáo viên: danh sách đề (kèm tên chủ đề + kỹ năng) để chọn khi tạo buổi thi.
export async function listAllTests(): Promise<TestWithTopic[]> {
  const rows = unwrap<
    {
      id: string;
      title: string | null;
      version_label: string;
      purpose: string;
      active: boolean;
      topics: { name: string; skill: Skill; category?: "regular" | "intensive_2026" | "placement" | null } | null;
    }[]
  >(
    await db()
      .from("tests")
      .select("id,title,version_label,purpose,active,topics(name,skill,category)")
      .order("created_at"),
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    version_label: r.version_label,
    purpose: r.purpose,
    active: r.active,
    topic_name: r.topics?.name ?? "?",
    topic_category: r.topics?.category ?? "regular",
    skill: (r.topics?.skill ?? "reading") as Skill,
  }));
}

export async function listSessions(): Promise<ExamSession[]> {
  return unwrap(await db().from("exam_sessions").select("*").order("created_at", { ascending: false }));
}
export async function saveSession(s: Partial<ExamSession>): Promise<ExamSession> {
  return unwrap(await db().from("exam_sessions").upsert(s).select().single()) as ExamSession;
}
export async function deleteSession(id: string): Promise<void> {
  const { error } = await db().from("exam_sessions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- Phase C: tra mã học viên (anon) ----------
export async function studentByCode(code: string): Promise<StudentByCode | null> {
  const res = await db().rpc("rpc_student_by_code", { p_code: code });
  return (unwrap(res) ?? null) as StudentByCode | null;
}

// ---------- Phase C: Roster (giáo viên) ----------
export async function listClasses(): Promise<ClassRow[]> {
  return unwrap(await db().from("classes").select("*").order("name"));
}
export async function saveClass(c: Partial<ClassRow>): Promise<ClassRow> {
  return unwrap(await db().from("classes").upsert(c).select().single()) as ClassRow;
}
export async function deleteClass(id: string): Promise<void> {
  const { error } = await db().from("classes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listStudents(): Promise<Student[]> {
  return unwrap(await db().from("students").select("*").order("full_name"));
}
export async function saveStudent(s: Partial<Student>): Promise<Student> {
  return unwrap(await db().from("students").upsert(s).select().single()) as Student;
}
export async function deleteStudent(id: string): Promise<void> {
  const { error } = await db().from("students").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- Vận hành: giáo viên, phân quyền, lớp phụ trách ----------
export async function listProfiles(): Promise<Profile[]> {
  return unwrap(
    await db().from("profiles").select("id,email,full_name,role,active,created_at").order("email"),
  ) as Profile[];
}

export async function updateProfile(id: string, patch: Partial<Profile>): Promise<Profile> {
  return unwrap(await db().from("profiles").update(patch).eq("id", id).select().single()) as Profile;
}

export async function createStaffAccount(args: {
  email: string;
  password: string;
  full_name: string | null;
  role: Profile["role"];
  active: boolean;
}): Promise<Profile> {
  const res = await db().functions.invoke("create-staff-account", { body: args });
  if (res.error) throw new Error(res.error.message);
  const data = res.data as { profile?: Profile; error?: string } | null;
  if (data?.error) throw new Error(data.error);
  if (!data?.profile) throw new Error("Không nhận được hồ sơ tài khoản mới.");
  return data.profile;
}

export async function listClassTeachers(): Promise<ClassTeacher[]> {
  return unwrap(await db().from("class_teachers").select("*").order("created_at")) as ClassTeacher[];
}

export async function assignTeacherToClass(classId: string, teacherId: string): Promise<void> {
  const { error } = await db().from("class_teachers").upsert({ class_id: classId, teacher_id: teacherId });
  if (error) throw new Error(error.message);
}

export async function removeTeacherFromClass(classId: string, teacherId: string): Promise<void> {
  const { error } = await db().from("class_teachers").delete().eq("class_id", classId).eq("teacher_id", teacherId);
  if (error) throw new Error(error.message);
}

// ---------- Giáo viên (đăng nhập) ----------
export async function listTopics(): Promise<Topic[]> {
  return unwrap(await db().from("topics").select("*").order("sort_order").order("name"));
}

export async function saveTopic(t: Partial<Topic>): Promise<Topic> {
  if (t.id) {
    const { id, ...patch } = t;
    return unwrap(await db().from("topics").update(patch).eq("id", id).select().single()) as Topic;
  }

  return unwrap(await db().from("topics").insert(t).select().single()) as Topic;
}

export async function deleteTopic(id: string): Promise<void> {
  const tests = unwrap<{ id: string }[]>(await db().from("tests").select("id").eq("topic_id", id));
  await deleteTestsByIds(tests.map((t) => t.id));
  const { error } = await db().from("topics").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listTests(topicId: string): Promise<Test[]> {
  return unwrap(await db().from("tests").select("*").eq("topic_id", topicId).order("version_label"));
}

export async function getTopic(id: string): Promise<Topic> {
  return unwrap(await db().from("topics").select("*").eq("id", id).single()) as Topic;
}

export async function getTestAdmin(id: string): Promise<Test> {
  return unwrap(await db().from("tests").select("*").eq("id", id).single()) as Test;
}

export async function saveTest(t: Partial<Test>): Promise<Test> {
  return unwrap(await db().from("tests").upsert(t).select().single()) as Test;
}

export async function deleteTest(id: string): Promise<void> {
  await deleteTestsByIds([id]);
}

async function deleteTestsByIds(testIds: string[]): Promise<void> {
  if (testIds.length === 0) return;

  const sessions = unwrap<{ id: string }[]>(await db().from("exam_sessions").select("id").in("test_id", testIds));
  const sessionIds = sessions.map((s) => s.id);

  if (sessionIds.length > 0) {
    {
      const { error } = await db().from("submissions").delete().in("session_id", sessionIds);
      if (error) throw new Error(error.message);
    }
    {
      const { error } = await db().from("exam_sessions").delete().in("id", sessionIds);
      if (error) throw new Error(error.message);
    }
  }

  {
    const { error } = await db().from("submissions").delete().in("test_id", testIds);
    if (error) throw new Error(error.message);
  }
  {
    const { error } = await db().from("questions").delete().in("test_id", testIds);
    if (error) throw new Error(error.message);
  }
  {
    const { error } = await db().from("passages").delete().in("test_id", testIds);
    if (error) throw new Error(error.message);
  }
  const { error } = await db().from("tests").delete().in("id", testIds);
  if (error) throw new Error(error.message);
}

export async function listPassages(testId: string): Promise<Passage[]> {
  return unwrap(await db().from("passages").select("*").eq("test_id", testId).order("sort_order"));
}

export async function savePassage(p: Partial<Passage>): Promise<Passage> {
  return unwrap(await db().from("passages").upsert(p).select().single()) as Passage;
}

export async function deletePassage(id: string): Promise<void> {
  const { error } = await db().from("passages").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listQuestions(testId: string): Promise<Question[]> {
  return unwrap(await db().from("questions").select("*").eq("test_id", testId).order("sort_order"));
}

export async function saveQuestion(q: Partial<Question>): Promise<Question> {
  return unwrap(await db().from("questions").upsert(q).select().single()) as Question;
}

export async function deleteQuestion(id: string): Promise<void> {
  const { error } = await db().from("questions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- Dashboard ----------
export async function listSubmissions(): Promise<Submission[]> {
  // Kèm đề bài (join tests) để GV thấy ĐỀ ngay khi chấm — khỏi mở đề riêng.
  return unwrap(
    await db().from("submissions").select("*, tests(prompt, title)").order("submitted_at", { ascending: false }),
  );
}

export async function updateSubmission(id: string, patch: Partial<Submission>): Promise<void> {
  const { error } = await db().from("submissions").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteSubmission(id: string): Promise<void> {
  const { error } = await db().from("submissions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- Phiếu khảo sát chức năng (/khao-sat) ----------
export interface SurveyResponse {
  id: string;
  survey_key: string;
  respondent: string | null;
  answers: Record<string, string[]>;
  markdown: string | null;
  created_at: string;
  updated_at: string;
}

// Nộp phiếu qua RPC security definer (anon gửi được, không mở insert thẳng vào bảng).
// Truyền lại id của lần nộp trước để cập nhật đúng bản ghi thay vì tạo bản trùng.
export async function submitSurvey(args: {
  surveyKey: string;
  respondent: string;
  answers: Record<string, string[]>;
  markdown: string;
  id?: string | null;
}): Promise<{ id: string }> {
  const res = await db().rpc("rpc_submit_survey", {
    p_survey_key: args.surveyKey,
    p_respondent: args.respondent || null,
    p_answers: args.answers,
    p_markdown: args.markdown,
    p_id: args.id ?? null,
    p_user_agent: typeof navigator === "undefined" ? null : navigator.userAgent.slice(0, 300),
  });
  return unwrap(res) as { id: string };
}

// Giáo viên đã đăng nhập xem danh sách phản hồi.
export async function listSurveyResponses(surveyKey?: string): Promise<SurveyResponse[]> {
  let q = db().from("survey_responses").select("*").order("created_at", { ascending: false });
  if (surveyKey) q = q.eq("survey_key", surveyKey);
  return unwrap(await q) as SurveyResponse[];
}

// ---------- Listening v2 (thử nghiệm, chưa thay bài thi hiện tại) ----------
// Dùng RPC riêng: câu hỏi theo đúng thứ tự, lựa chọn không xáo, có max_words.
export async function getTestV2(testId: string): Promise<PublicTest> {
  const res = await db().rpc("rpc_get_test_v2", { p_test_id: testId });
  const data = unwrap(res) as PublicTest;
  if (!data || !data.test) throw new Error("Không tìm thấy đề (hoặc đề đã bị khóa).");
  return data;
}

// ===== Nhập đề bằng AI =====
// Bot gửi bản nháp qua Edge Function; app chỉ đọc, duyệt hoặc bỏ.

export async function listTestImportDrafts(): Promise<TestImportDraft[]> {
  return unwrap(
    await db()
      .from("test_import_drafts")
      .select("*")
      .in("status", ["suggested", "error"])
      .order("created_at", { ascending: false }),
  ) as TestImportDraft[];
}

export async function markTestImportApplied(draftId: string, testId: string): Promise<void> {
  unwrap(await db().rpc("rpc_mark_test_import_applied", { p_draft_id: draftId, p_test_id: testId }));
}

export async function discardTestImportDraft(draftId: string): Promise<void> {
  unwrap(await db().rpc("rpc_discard_test_import_draft", { p_draft_id: draftId }));
}
