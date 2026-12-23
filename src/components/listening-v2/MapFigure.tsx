// Ảnh bản đồ / sơ đồ cho nhóm câu hỏi label.
// Trên điện thoại ảnh bị thu nhỏ rất khó đọc, nên bấm vào là phóng to toàn màn hình,
// kéo xem được từng góc rồi đóng lại.
import { useEffect, useState } from "react";

export default function MapFigure({ src, label }: { src: string; label: string }) {
  const [zoom, setZoom] = useState(false);
  const [broken, setBroken] = useState(false);

  // Mở ảnh to thì khoá cuộn nền và cho phím Esc đóng lại.
  useEffect(() => {
    if (!zoom) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [zoom]);

  // Link ảnh hỏng thì báo rõ, không để khung vỡ thành một vệt mỏng khó hiểu.
  if (broken) {
    return (
      <figure className="v2-map v2-map-broken">
        <p>Không tải được sơ đồ. Báo giáo viên kiểm tra lại link ảnh của tư liệu này.</p>
      </figure>
    );
  }

  return (
    <>
      <figure className="v2-map">
        <button type="button" className="v2-map-btn" onClick={() => setZoom(true)} aria-label={`Phóng to ${label}`}>
          <img src={src} alt={label} loading="lazy" onError={() => setBroken(true)} />
          <span className="v2-map-hint">🔍 Bấm để phóng to</span>
        </button>
      </figure>

      {zoom && (
        <div className="v2-zoom" role="dialog" aria-modal="true" aria-label={label} onClick={() => setZoom(false)}>
          <button type="button" className="v2-zoom-close" onClick={() => setZoom(false)} aria-label="Đóng">
            ✕
          </button>
          <div className="v2-zoom-scroll" onClick={(e) => e.stopPropagation()}>
            <img src={src} alt={label} />
          </div>
        </div>
      )}
    </>
  );
}
