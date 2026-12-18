// Thư viện bài nghe — gom theo chủ đề Listening, vào từng đề để luyện với player.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { listExams } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { ErrorBox, Spinner } from "../../components/common";
import ListeningShell from "./ListeningShell";
import type { ExamListItem } from "../../lib/types";

export default function ListeningLabPage() {
  const exams = useAsync<ExamListItem[]>(listExams, []);
  const topics = useMemo(() => (exams.data ?? []).filter((e) => e.skill === "listening"), [exams.data]);
  const totalTests = topics.reduce((sum, t) => sum + t.tests.length, 0);

  return (
    <ListeningShell>
      <section className="ll-hero">
        <span className="eyebrow">Listening practice</span>
        <h1>Luyện nghe có transcript bám theo audio</h1>
        <p className="muted">
          Nghe, tua theo từng câu, lặp lại câu khó và chỉnh tốc độ. Transcript sẽ sáng lên đúng câu đang phát.
        </p>
        <div className="ll-hero-stats">
          <div>
            <strong>{topics.length}</strong>
            <span>chủ đề</span>
          </div>
          <div>
            <strong>{totalTests}</strong>
            <span>bài nghe</span>
          </div>
        </div>
      </section>

      {exams.loading && <Spinner label="Đang tải thư viện nghe…" />}
      {exams.error && <ErrorBox msg={exams.error} />}
      {exams.data && topics.length === 0 && (
        <div className="empty-state">
          Chưa có bài nghe nào được mở. Giáo viên tạo chủ đề ở <strong>Admin → Đề Nghe</strong>, thêm audio và
          transcript cho từng section.
        </div>
      )}

      <div className="ll-topic-list">
        {topics.map((topic) => (
          <section className="ll-topic" key={topic.topic_id}>
            <h2>{topic.topic_name}</h2>
            <div className="ll-test-grid">
              {topic.tests.map((test) => (
                <Link className="ll-test-card" key={test.id} to={`/listening/${test.id}`}>
                  <span className="ll-test-icon" aria-hidden="true">
                    🎧
                  </span>
                  <strong>{test.title || `Đề ${test.version_label}`}</strong>
                  <span className="muted small">
                    Bản {test.version_label} · {test.time_limit_min} phút
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ListeningShell>
  );
}
