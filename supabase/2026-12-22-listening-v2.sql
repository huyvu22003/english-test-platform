-- =====================================================================
-- LISTENING V2 (thử nghiệm) — CHỈ THÊM, không sửa gì bài thi hiện tại.
-- Mặc định giữ nguyên hành vi cũ nên đề đang chạy không đổi.
-- (Đã áp dụng trên production ngày 2026-12-22.)
-- =====================================================================

-- Phút chuyển đáp án sau khi hết audio (IELTS thật: 10).
alter table tests add column if not exists transfer_minutes int not null default 0;

-- Giới hạn số từ mỗi câu ("NO MORE THAN TWO WORDS"). null = không kiểm tra.
alter table questions add column if not exists max_words int;

-- RPC riêng cho v2. KHÔNG đụng rpc_get_test (bài thi hiện tại đang dùng).
-- Khác bản cũ 3 điểm, đều là chủ ý cho bài Nghe:
--   1. Câu hỏi theo ĐÚNG sort_order (không xáo) — câu 1..40 bám theo audio.
--   2. Lựa chọn giữ nguyên thứ tự — khớp A/B/C in trên đề giấy.
--   3. Trả thêm max_words để client kiểm tra giới hạn số từ.
create or replace function rpc_get_test_v2(p_test_id uuid)
returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'test', (select to_jsonb(t) from tests t where t.id = p_test_id and t.active),
    'topic', (select jsonb_build_object('name', tp.name, 'skill', tp.skill)
              from tests t join topics tp on tp.id = t.topic_id where t.id = p_test_id),
    'passages', (select coalesce(jsonb_agg(to_jsonb(p) order by p.sort_order), '[]')
                 from passages p where p.test_id = p_test_id),
    'questions', (select coalesce(jsonb_agg(
                    jsonb_build_object(
                      'id', q.id,
                      'passage_id', q.passage_id,
                      'qtype', q.qtype,
                      'prompt', q.prompt,
                      'points', q.points,
                      'max_words', q.max_words,
                      'options', coalesce(q.options, '[]'::jsonb)
                    ) order by q.sort_order), '[]')
                  from questions q where q.test_id = p_test_id)
  );
$$;

grant execute on function rpc_get_test_v2(uuid) to anon, authenticated;
