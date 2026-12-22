-- =====================================================================
-- PHIẾU KHẢO SÁT CHỨC NĂNG (/khao-sat)
-- Giáo viên mở link trên điện thoại, điền xong bấm Lưu -> vào thẳng DB.
-- Không cần đăng nhập: đi qua RPC security definer, KHÔNG mở insert cho anon.
-- (Đã áp dụng trên production ngày 2026-12-22.)
-- =====================================================================

create table if not exists survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_key text not null default 'listening-exam',
  respondent text,
  answers jsonb not null default '{}'::jsonb,
  markdown text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists survey_responses_key_idx on survey_responses (survey_key, created_at desc);

alter table survey_responses enable row level security;

-- Giáo viên đã đăng nhập đọc được phản hồi.
drop policy if exists survey_teacher_read on survey_responses;
create policy survey_teacher_read on survey_responses
  for select to authenticated using (true);

-- Nộp phiếu. Trả id để lần lưu sau cập nhật đúng bản ghi, không tạo bản trùng.
create or replace function rpc_submit_survey(
  p_survey_key text,
  p_respondent text,
  p_answers jsonb,
  p_markdown text,
  p_id uuid default null,
  p_user_agent text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers phải là object.';
  end if;

  if p_id is not null and exists (select 1 from survey_responses where id = p_id) then
    update survey_responses set
      respondent = nullif(btrim(coalesce(p_respondent, '')), ''),
      answers    = p_answers,
      markdown   = p_markdown,
      user_agent = coalesce(p_user_agent, user_agent),
      updated_at = now()
    where id = p_id
    returning id into v_id;
  else
    insert into survey_responses (survey_key, respondent, answers, markdown, user_agent)
    values (
      coalesce(nullif(btrim(p_survey_key), ''), 'listening-exam'),
      nullif(btrim(coalesce(p_respondent, '')), ''),
      p_answers, p_markdown, p_user_agent
    )
    returning id into v_id;
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

grant execute on function rpc_submit_survey(text, text, jsonb, text, uuid, text) to anon, authenticated;
