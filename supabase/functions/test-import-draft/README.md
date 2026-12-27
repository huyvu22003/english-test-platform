# test-import-draft — bot gửi đề đã bóc về app

Giữ đúng khuôn `writing-ai-draft`: bot làm ở ngoài, POST kết quả về đây, app lưu
thành **bản nháp**. Giáo viên duyệt trong `/admin/nhap-ai` thì mới thành đề thật.
**AI không bao giờ tự tạo đề.**

## Gọi thế nào

```
POST https://qpwwxqrcexhsvnewgheq.supabase.co/functions/v1/test-import-draft
Content-Type: application/json
x-internal-secret: <TEST_IMPORT_SECRET, không có thì dùng WRITING_GRADER_SECRET>
```

Sai secret hoặc thiếu → `401`. Chưa cấu hình secret nào → `500` (đóng cửa, không
nhận bừa).

## Gửi đề bóc được

```json
{
  "action": "draft",
  "source_name": "Reading_Passage_1.pdf",
  "payload": {
    "topic_name": "Complete IELTS 4-5 — Test 1",
    "skill": "reading",
    "test": {
      "version_label": "AI-01",
      "title": "Passage 1 & 2",
      "time_limit_min": 40,
      "transfer_minutes": 0,
      "audio_play_once": false
    },
    "passages": [
      { "kind": "reading", "body": "A   Đoạn A...\n\nB   Đoạn B..." },
      { "kind": "image", "media_url": null },
      { "kind": "audio", "media_url": null, "duration_sec": 128 }
    ],
    "questions": [
      {
        "qtype": "fill",
        "prompt": "William learned some ________ from a library book.",
        "correct": ["basic physics", "physics"],
        "max_words": 2,
        "points": 1,
        "passage_index": 0
      }
    ]
  }
}
```

Trả về `{ "ok": true, "result": { "id": "<uuid bản nháp>" } }`.

### Các trường

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `topic_name` | ✅ | Tên chủ đề. Tạo ra sẽ **ẩn**, cô bật khi muốn học viên thấy. |
| `skill` | ✅ | `reading` · `listening` · `writing` · `use_of_english` · `speaking` |
| `test.time_limit_min` | | Mặc định 40 |
| `passages[].kind` | ✅ | `reading` (cần `body`) · `audio` · `image` (cần `media_url`) |
| `questions[].qtype` | ✅ | `fill` · `single` · `multi` · `tfng` |
| `questions[].prompt` | ✅ | Đề bài |
| `questions[].correct` | ✅ | Xem bảng dưới |
| `questions[].options` | với single/multi | Ít nhất 2 lựa chọn |
| `questions[].max_words` | với fill | "NO MORE THAN TWO WORDS" → `2` |
| `questions[].select_count` | với multi | "Choose TWO letters" → `2` |
| `questions[].passage_index` | | Chỉ số trong mảng `passages`, tính từ 0 |

### Viết `correct` thế nào

| qtype | Dạng | Ví dụ |
|---|---|---|
| `fill` | mảng mọi cách viết được chấp nhận | `["39 feet", "39 ft", "39"]` |
| `single` | mảng 1 phần tử, **phải khớp đúng một chuỗi trong `options`** | `["C"]` |
| `multi` | mảng, mọi phần tử phải có trong `options` | `["A", "D"]` |
| `tfng` | một chuỗi | `"true"` · `"false"` · `"notgiven"` |

## Bóc hỏng thì báo về

```json
{ "action": "error", "source_name": "de_scan_mo.pdf", "error": "File scan quá mờ, không đọc được số câu 12-18." }
```

Bản nháp hiện trong app với trạng thái lỗi, kèm lý do — hơn là im lặng để cô
ngồi đợi một đề không bao giờ tới.

## Đề bóc ra sẽ bị soát lại

Edge Function chỉ chặn rác về hình dạng. App soát nội dung ở bước xem trước và
**chặn tạo đề** nếu còn lỗi:

- đáp án `single`/`multi` không nằm trong `options` (AI bịa đáp án)
- đáp án `fill` dài hơn `max_words` của chính câu đó
- `select_count` lệch với số đáp án đúng
- `passage_index` trỏ vào tư liệu không tồn tại
- `tfng` có đáp án ngoài true/false/notgiven

Cảnh báo (vẫn tạo được): thiếu link audio/ảnh, hai câu trùng đề bài.

Bot nên tự kiểm các điểm trên trước khi gửi — gửi sạch thì cô bấm một nút là xong.
