-- =====================================================================
-- LISTENING LAB — Phase 1: transcript có timestamp cho player nghe
-- GV dán transcript thô -> bot OpenClaw canh giờ (forced alignment) ->
-- callback lưu transcript_cues -> player highlight/tua theo câu.
-- Repo KHÔNG chứa AI key/bot token; chỉ 1 secret nội bộ để xác thực bot.
-- =====================================================================

-- 1. Cột mới trên passages (section nghe = passage kind='audio').
alter table passages add column if not exists transcript_raw text;      -- GV dán, chưa có mốc giờ
alter table passages add column if not exists transcript_cues jsonb;    -- [{i,start,end,text}]
alter table passages add column if not exists duration_sec numeric;
alter table passages add column if not exists align_status text;        -- null/pending/aligned/error
alter table passages add column if not exists align_error text;
alter table passages add column if not exists aligned_at timestamptz;

-- 2. Bot POLL các section cần canh giờ; đồng thời khóa mềm (pending),
--    cho retry sau 15' nếu treo.
create or replace function rpc_list_alignment_tasks(p_limit int default 3)
returns jsonb language sql security definer set search_path = public as $$
  with eligible as (
    select p.id
    from passages p
    where p.kind = 'audio'
      and p.media_url is not null and length(btrim(p.media_url)) > 0
      and p.transcript_raw is not null and length(btrim(p.transcript_raw)) > 0
      and (
        p.align_status is null
        or p.align_status = 'error'
        or (p.align_status = 'pending' and (p.aligned_at is null or p.aligned_at < now() - interval '15 minutes'))
      )
    order by p.id
    limit greatest(1, least(p_limit, 10))
  ),
  locked as (
    update passages p set align_status = 'pending', aligned_at = now()
    from eligible e where p.id = e.id
    returning p.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'passage_id', p.id,
           'audio_url', p.media_url,
           'transcript_raw', p.transcript_raw,
           'test_id', p.test_id,
           'test_title', t.title,
           'topic_name', tp.name
         ) order by p.id), '[]')
  from passages p
  join locked l on l.id = p.id
  left join tests t on t.id = p.test_id
  left join topics tp on tp.id = t.topic_id;
$$;

-- 3. Bot gửi kết quả canh giờ. Idempotent: ghi đè cues của chính section đó.
create or replace function rpc_save_transcript_cues(
  p_passage_id uuid,
  p_cues jsonb,
  p_duration_sec numeric default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if not exists (select 1 from passages where id = p_passage_id) then
    raise exception 'Không tìm thấy tư liệu %', p_passage_id;
  end if;
  if p_cues is null or jsonb_typeof(p_cues) <> 'array' or jsonb_array_length(p_cues) = 0 then
    raise exception 'cues phải là mảng không rỗng.';
  end if;

  -- Mỗi cue cần start/end số và text không rỗng, start <= end.
  select count(*) into v_count
  from jsonb_array_elements(p_cues) c
  where jsonb_typeof(c->'start') = 'number'
    and jsonb_typeof(c->'end') = 'number'
    and (c->>'end')::numeric >= (c->>'start')::numeric
    and coalesce(btrim(c->>'text'), '') <> '';
  if v_count <> jsonb_array_length(p_cues) then
    raise exception 'Mỗi cue cần start/end dạng số (end >= start) và text không rỗng.';
  end if;

  update passages set
    transcript_cues = p_cues,
    duration_sec    = coalesce(p_duration_sec, duration_sec),
    align_status    = 'aligned',
    align_error     = null,
    aligned_at      = now()
  where id = p_passage_id;

  return jsonb_build_object('passage_id', p_passage_id, 'cues', jsonb_array_length(p_cues), 'align_status', 'aligned');
end;
$$;

-- 4. Bot báo lỗi canh giờ — giữ transcript_raw để retry / GV xử lý tay.
create or replace function rpc_mark_alignment_error(p_passage_id uuid, p_error text)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update passages set align_status = 'error', align_error = p_error, aligned_at = now()
  where id = p_passage_id;
  if not found then
    raise exception 'Không tìm thấy tư liệu %', p_passage_id;
  end if;
  return jsonb_build_object('passage_id', p_passage_id, 'align_status', 'error');
end;
$$;

-- 5. Khóa quyền: chỉ service_role (Edge Function/bot).
revoke execute on function rpc_list_alignment_tasks(int) from public, anon, authenticated;
revoke execute on function rpc_save_transcript_cues(uuid, jsonb, numeric) from public, anon, authenticated;
revoke execute on function rpc_mark_alignment_error(uuid, text) from public, anon, authenticated;
grant execute on function rpc_list_alignment_tasks(int) to service_role;
grant execute on function rpc_save_transcript_cues(uuid, jsonb, numeric) to service_role;
grant execute on function rpc_mark_alignment_error(uuid, text) to service_role;

-- Ghi chú: rpc_get_test dùng to_jsonb(p) cho passages nên transcript_cues
-- tự động có mặt cho player, không cần sửa RPC đó.
