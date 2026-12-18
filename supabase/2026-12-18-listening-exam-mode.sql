-- =====================================================================
-- LISTENING EXAM MODE — audio chỉ nghe 1 lần (theo yêu cầu GV)
-- Bật/tắt theo từng đề, mặc định tắt để không ảnh hưởng đề đang chạy.
-- =====================================================================

alter table tests add column if not exists audio_play_once boolean not null default false;

-- rpc_get_test dùng to_jsonb(t) cho 'test' nên cờ này tự chảy sang client,
-- không cần sửa RPC.
