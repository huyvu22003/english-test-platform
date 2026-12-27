// Khung đọc cho bài Reading trong phòng thi v2.
// Màn rộng: bài đọc nằm cột trái, cuộn độc lập với cột câu hỏi.
// Điện thoại: bài đọc và câu hỏi là hai thẻ, bấm qua lại — chia đôi màn hình
// điện thoại thì cả hai bên đều quá hẹp để đọc.
import type { Passage } from "../../lib/types";

export default function ReadingPanel({ passages }: { passages: Passage[] }) {
  return (
    <div className="v2-read">
      {passages.map((p) => (
        <article key={p.id} className="v2-read-passage">
          {p.media_url && <img src={p.media_url} alt="" className="v2-read-img" />}
          {p.body && (
            <div className="v2-read-body">
              {p.body.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para.trim()}</p>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
