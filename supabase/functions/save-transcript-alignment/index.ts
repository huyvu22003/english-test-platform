// Callback: bot OpenClaw gửi transcript ĐÃ CANH GIỜ về đây.
// - action "cues" (mặc định): lưu mảng cue [{start,end,text}] -> align_status='aligned'
// - action "error": ghi align_error, giữ transcript_raw để retry / GV xử lý tay.
// Bảo vệ bằng secret nội bộ ALIGNMENT_SECRET.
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

interface RawCue {
  start?: number;
  end?: number;
  text?: string;
}

const MAX_CUES = 2000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secret = Deno.env.get("ALIGNMENT_SECRET");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Missing Supabase function environment." }, 500);
  if (!secret) return json({ error: "ALIGNMENT_SECRET chưa được cấu hình." }, 500);
  if ((req.headers.get("x-internal-secret") ?? "") !== secret) return json({ error: "Unauthorized." }, 401);

  const payload = (await req.json().catch(() => null)) as {
    passage_id?: string;
    action?: "cues" | "error";
    cues?: RawCue[];
    duration_sec?: number;
    error?: string;
  } | null;

  const passageId = payload?.passage_id;
  if (!passageId) return json({ error: "Thiếu passage_id." }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (payload?.action === "error") {
    const { data, error } = await admin.rpc("rpc_mark_alignment_error", {
      p_passage_id: passageId,
      p_error: payload.error ?? "Canh giờ transcript thất bại (không rõ nguyên nhân).",
    });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true, result: data });
  }

  if (!Array.isArray(payload?.cues) || payload.cues.length === 0) {
    return json({ error: "cues phải là mảng không rỗng." }, 400);
  }
  if (payload.cues.length > MAX_CUES) {
    return json({ error: `Quá nhiều cue (tối đa ${MAX_CUES}).` }, 400);
  }

  // Chuẩn hóa + validate trước khi gọi RPC: start/end số, end >= start, text không rỗng.
  const cues: { i: number; start: number; end: number; text: string }[] = [];
  for (const [i, c] of payload.cues.entries()) {
    const start = Number(c?.start);
    const end = Number(c?.end);
    const text = String(c?.text ?? "").trim();
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || !text) {
      return json({ error: `Cue #${i + 1} không hợp lệ (cần start/end số, end >= start, text không rỗng).` }, 400);
    }
    cues.push({ i, start, end, text });
  }

  const { data, error } = await admin.rpc("rpc_save_transcript_cues", {
    p_passage_id: passageId,
    p_cues: cues,
    p_duration_sec: Number.isFinite(Number(payload?.duration_sec)) ? Number(payload.duration_sec) : null,
  });
  if (error) return json({ error: error.message }, 400);
  return json({ ok: true, result: data });
});
