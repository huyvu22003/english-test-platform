// Callback ingest: bot OpenClaw gửi ĐỀ ĐÃ BÓC từ file về đây.
// Giữ đúng khuôn của writing-ai-draft:
// - Bảo vệ bằng secret nội bộ ở header x-internal-secret.
// - action "draft": lưu thành BẢN NHÁP (status 'suggested') — KHÔNG tạo đề thật.
//   Giáo viên duyệt trong app thì mới thành đề. AI không bao giờ tự tạo đề.
// - action "error": ghi lại lỗi để cô biết file nào bóc hỏng, thay vì im lặng.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-internal-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const QTYPES = ["single", "multi", "tfng", "fill"];
const KINDS = ["reading", "audio", "image"];
const SKILLS = ["writing", "reading", "listening", "use_of_english", "speaking"];

// Chỉ kiểm tra HÌNH DẠNG, đủ để chặn rác ngay cửa. Soát nội dung chi tiết
// (đáp án có nằm trong options không, đánh số có liền mạch không...) để app làm
// ở bước xem trước, nơi cô sửa được ngay.
function shapeErrors(p: Record<string, unknown> | null): string[] {
  const e: string[] = [];
  if (!p || typeof p !== "object") return ["payload phải là một object JSON."];

  if (typeof p.topic_name !== "string" || !p.topic_name.trim()) e.push("Thiếu topic_name.");
  if (typeof p.skill !== "string" || !SKILLS.includes(p.skill)) {
    e.push(`skill phải là một trong: ${SKILLS.join(", ")}.`);
  }

  const qs = p.questions;
  if (!Array.isArray(qs) || qs.length === 0) {
    e.push("questions phải là mảng và có ít nhất 1 câu.");
  } else {
    if (qs.length > 300) e.push("Quá 300 câu trong một lần nhập.");
    qs.forEach((raw, i) => {
      const q = raw as Record<string, unknown>;
      const at = `Câu ${i + 1}:`;
      if (!q || typeof q !== "object") return void e.push(`${at} không phải object.`);
      if (typeof q.qtype !== "string" || !QTYPES.includes(q.qtype)) {
        e.push(`${at} qtype phải là một trong ${QTYPES.join(", ")}.`);
      }
      if (typeof q.prompt !== "string" || !q.prompt.trim()) e.push(`${at} thiếu prompt.`);
      if (q.correct === undefined || q.correct === null) e.push(`${at} thiếu correct.`);
    });
  }

  const ps = p.passages;
  if (ps !== undefined && ps !== null) {
    if (!Array.isArray(ps)) {
      e.push("passages phải là mảng.");
    } else {
      ps.forEach((raw, i) => {
        const pg = raw as Record<string, unknown>;
        if (!pg || typeof pg !== "object") return void e.push(`Tư liệu ${i + 1}: không phải object.`);
        if (typeof pg.kind !== "string" || !KINDS.includes(pg.kind)) {
          e.push(`Tư liệu ${i + 1}: kind phải là một trong ${KINDS.join(", ")}.`);
        }
      });
    }
  }
  return e;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  // Dùng secret riêng nếu có; không thì dùng lại secret OpenClaw đang dùng cho Writing,
  // để chạy được ngay mà không phải cấu hình thêm.
  const secret = Deno.env.get("TEST_IMPORT_SECRET") || Deno.env.get("WRITING_GRADER_SECRET");

  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Missing Supabase function environment." }, 500);
  if (!secret) return json({ error: "TEST_IMPORT_SECRET / WRITING_GRADER_SECRET chưa được cấu hình." }, 500);
  if ((req.headers.get("x-internal-secret") ?? "") !== secret) return json({ error: "Unauthorized." }, 401);

  const body = (await req.json().catch(() => null)) as {
    action?: "draft" | "error";
    source_name?: string;
    payload?: Record<string, unknown>;
    error?: string;
  } | null;

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (body?.action === "error") {
    const { data, error } = await admin.rpc("rpc_mark_test_import_error", {
      p_source_name: body.source_name ?? null,
      p_error: body.error ?? null,
    });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, result: data });
  }

  const errs = shapeErrors(body?.payload ?? null);
  if (errs.length) return json({ error: "Đề bóc ra không hợp lệ.", details: errs.slice(0, 20) }, 400);

  const { data, error } = await admin.rpc("rpc_save_test_import_draft", {
    p_source_name: body?.source_name ?? null,
    p_payload: body!.payload,
  });
  if (error) return json({ error: error.message }, 400);

  return json({ ok: true, result: data });
});
