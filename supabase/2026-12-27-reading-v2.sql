-- Phòng thi v2 nhận thêm bài Đọc.
-- Chỉ THÊM cột và cập nhật RPC của riêng v2; rpc_get_test (bài thi cũ) giữ nguyên.

-- "Choose TWO letters A-E": số đáp án PHẢI chọn cho câu multi. null = không ràng buộc,
-- nên mọi câu hiện có giữ nguyên hành vi.
alter table questions add column if not exists select_count int;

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
                      'select_count', q.select_count,
                      'options', coalesce(q.options, '[]'::jsonb)
                    ) order by q.sort_order), '[]')
                  from questions q where q.test_id = p_test_id)
  );
$$;

grant execute on function rpc_get_test_v2(uuid) to anon, authenticated;
