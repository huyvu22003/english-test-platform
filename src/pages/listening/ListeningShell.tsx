// Khung riêng cho Listening Lab — nav + nhận diện tách khỏi trang chính,
// để cảm giác như một site con nhưng vẫn dùng chung auth/dữ liệu.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "../../components/Logo";

export default function ListeningShell({ children, breadcrumb }: { children: ReactNode; breadcrumb?: ReactNode }) {
  return (
    <div className="ll-shell">
      <header className="ll-top">
        <Link to="/listening" className="ll-brand" aria-label="Listening Lab">
          <Logo height={28} />
          <span className="ll-brand-name">Listening Lab</span>
        </Link>
        <nav className="ll-nav">
          <Link className="link" to="/listening">
            Thư viện nghe
          </Link>
          <Link className="link" to="/">
            ← Về trang chính
          </Link>
        </nav>
      </header>
      {breadcrumb && <div className="ll-crumb">{breadcrumb}</div>}
      <main id="main" className="ll-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
