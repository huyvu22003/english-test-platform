-- Nhập đề bằng AI — giữ đúng khuôn đang chạy cho Writing:
-- bot OpenClaw bóc đề ở ngoài, POST về Edge Function, lưu thành BẢN NHÁP.
-- Giáo viên duyệt trong app thì mới thành đề thật. AI không bao giờ tự tạo đề.

create table if not exists test_import_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- Tên file gốc, để cô biết bản nháp này từ đề nào.
  source_name text,
  -- suggested: chờ duyệt · applied: đã tạo thành đề · error: bot báo lỗi · discarded: bỏ
  status text not null default 'suggested'
    check (status in ('suggested', 'applied', 'error', 'discarded')),
  payload jsonb,
  error text,
  applied_test_id uuid references tests(id) on delete set null,
  applied_at timestamptz,
  applied_by uuid
);

create index if not exists test_import_drafts_status_idx
  on test_import_drafts (status, created_at desc);

alter table test_import_drafts enable row level security;

-- Chỉ người đã đăng nhập mới đọc/sửa được. anon không đụng tới được.
drop policy if exists "staff read import drafts" on test_import_drafts;
create policy "staff read import drafts" on test_import_drafts
  for select to authenticated using (true);

drop policy if exists "staff update import drafts" on test_import_drafts;
create policy "staff update import drafts" on test_import_drafts
  for update to authenticated using (true) with check (true);

-- Bot gọi qua Edge Function (service_role), nên 2 RPC này KHÔNG cấp cho anon.
create or replace function rpc_save_test_import_draft(
  p_source_name text,
  p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into test_import_drafts (source_name, payload, status)
  values (nullif(trim(coalesce(p_source_name, '')), ''), p_payload, 'suggested')
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function rpc_mark_test_import_error(
  p_source_name text,
  p_error text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into test_import_drafts (source_name, status, error)
  values (nullif(trim(coalesce(p_source_name, '')), ''), 'error',
          coalesce(nullif(trim(coalesce(p_error, '')), ''), 'Bóc đề thất bại (không rõ nguyên nhân).'))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

-- Đánh dấu đã duyệt. Việc tạo topic/đề/câu hỏi do app làm bằng các hàm sẵn có,
-- để dùng lại đúng đường đã chạy của trang Nhập CSV.
create or replace function rpc_mark_test_import_applied(
  p_draft_id uuid,
  p_test_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update test_import_drafts
  set status = 'applied', applied_test_id = p_test_id, applied_at = now(), applied_by = auth.uid()
  where id = p_draft_id and status = 'suggested';
  if not found then
    return jsonb_build_object('skipped', true);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rpc_discard_test_import_draft(p_draft_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update test_import_drafts set status = 'discarded'
  where id = p_draft_id and status in ('suggested', 'error');
  return jsonb_build_object('ok', found);
end;
$$;

revoke all on function rpc_save_test_import_draft(text, jsonb) from public, anon;
revoke all on function rpc_mark_test_import_error(text, text) from public, anon;
grant execute on function rpc_mark_test_import_applied(uuid, uuid) to authenticated;
grant execute on function rpc_discard_test_import_draft(uuid) to authenticated;
