-- =====================================================================
-- LISTENING V2 — Đợt 2: label bản đồ / sơ đồ
-- NỚI RỘNG ràng buộc kind: mọi giá trị cũ vẫn hợp lệ, không dữ liệu nào đổi.
-- Trang thi hiện tại lọc theo kind 'reading'/'audio' nên ảnh được BỎ QUA an toàn.
-- Câu label dùng qtype 'single' sẵn có (options = A,B,C…) nên CÁCH CHẤM GIỮ NGUYÊN.
-- (Đã áp dụng trên production ngày 2026-12-23.)
-- =====================================================================

alter table passages drop constraint if exists passages_kind_check;
alter table passages add constraint passages_kind_check
  check (kind in ('reading', 'audio', 'image'));
