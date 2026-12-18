// Trang luyện 1 đề nghe: chọn section (passage audio) rồi nghe với transcript canh giờ.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getTest } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { ErrorBox, Spinner } from "../../components/common";
import ListeningPlayer from "../../components/ListeningPlayer";
import ListeningShell from "./ListeningShell";
import type { PublicTest, TranscriptCue } from "../../lib/types";

export default function ListeningTestPage() {
  const { testId = "" } = useParams();
  const data = useAsync<PublicTest>(() => getTest(testId), [testId]);
  const [sectionIdx, setSectionIdx] = useState(0);

  const sections = useMemo(
    () => (data.data?.passages ?? []).filter((p) => p.kind === "audio" && p.media_url),
    [data.data],
  );
  const section = sections[sectionIdx];
  const cues: TranscriptCue[] = useMemo(() => {
    const raw = section?.transcript_cues;
    return Array.isArray(raw) ? [...raw].sort((a, b) => a.start - b.start) : [];
  }, [section]);

  if (data.loading)
    return (
      <ListeningShell>
        <Spinner label="Đang tải bài nghe…" />
      </ListeningShell>
    );
  if (data.error)
    return (
      <ListeningShell>
        <ErrorBox msg={data.error} />
      </ListeningShell>
    );
  if (!data.data) return null;

  const { test, topic } = data.data;

  return (
    <ListeningShell
      breadcrumb={
        <>
          <Link className="link" to="/listening">
            Thư viện nghe
          </Link>
          <span aria-hidden="true"> › </span>
          <span>{topic.name}</span>
        </>
      }
    >
      <div className="ll-test-head">
        <div>
          <span className="eyebrow dark">{topic.name}</span>
          <h1>{test.title || `Đề ${test.version_label}`}</h1>
        </div>
        <span className="pill small">{sections.length} section</span>
      </div>

      {sections.length === 0 ? (
        <div className="empty-state">
          Đề này chưa có section audio nào. Giáo viên thêm tư liệu loại <strong>Audio</strong> trong Trình soạn đề.
        </div>
      ) : (
        <>
          {sections.length > 1 && (
            <div className="ll-section-tabs" role="tablist" aria-label="Chọn section">
              {sections.map((s, i) => (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={i === sectionIdx}
                  className={i === sectionIdx ? "active" : ""}
                  onClick={() => setSectionIdx(i)}
                >
                  Section {i + 1}
                  {s.align_status === "aligned" && (
                    <span className="ll-tab-dot ok" title="Đã canh giờ transcript" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          )}

          {section?.media_url && (
            <ListeningPlayer
              key={section.id}
              src={section.media_url}
              cues={cues}
              rawTranscript={section.transcript_raw}
              title={`Transcript — Section ${sectionIdx + 1}`}
            />
          )}

          {section?.align_status === "pending" && (
            <p className="muted small">Transcript đang được canh giờ, lát nữa tải lại trang sẽ có.</p>
          )}
          {section?.align_status === "error" && section.align_error && (
            <p className="warn-text small">Canh giờ transcript lỗi: {section.align_error}</p>
          )}
        </>
      )}
    </ListeningShell>
  );
}
