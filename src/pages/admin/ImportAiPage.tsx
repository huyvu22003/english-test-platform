// Duyệt đề do AI bóc từ file.
// Bot OpenClaw bóc ở ngoài rồi POST về Edge Function test-import-draft; ở đây
// giáo viên soát rồi mới bấm tạo đề. AI không bao giờ tự tạo đề — giống hệt
// cách Writing đang chạy (AI gợi ý điểm, cô duyệt mới thành điểm thật).
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  discardTestImportDraft,
  listTestImportDrafts,
  markTestImportApplied,
  savePassage,
  saveQuestion,
  saveTest,
  saveTopic,
} from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { formatError, skillLabel } from "../../lib/utils";
import { validateDraft, normaliseCorrect, countBy, type TestImportPayload } from "../../lib/importDraft";
import { ErrorBox, Spinner } from "../../components/common";
import { AdminPageHeader } from "../../components/AdminPageHeader";
import type { TestImportDraft } from "../../lib/types";

const QTYPE_LABEL: Record<string, string> = {
  fill: "Điền từ",
  single: "Chọn một",
  multi: "Chọn nhiều",
  tfng: "True/False/NG",
};

export default function ImportAiPage() {
  const drafts = useAsync(listTestImportDrafts, []);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ testId: string; name: string } | null>(null);

  const list = drafts.data ?? [];
  const open = list.find((d) => d.id === openId) ?? null;
  const payload = (open?.payload ?? null) as TestImportPayload | null;
  const issues = open && open.status === "suggested" ? validateDraft(payload) : [];
  const errorCount = countBy(issues, "error");

  async function apply(draft: TestImportDraft, p: TestImportPayload) {
    setBusy(true);
    setErr("");
    try {
      // Topic để ẩn: cô bật khi thật sự muốn học viên thấy.
      const topic = await saveTopic({
        name: p.topic_name.trim(),
        skill: p.skill as never,
        active: false,
        sort_order: 900,
        category: "regular",
      });
      const test = await saveTest({
        topic_id: topic.id,
        version_label: p.test?.version_label?.trim() || "AI-01",
        title: p.test?.title?.trim() || null,
        time_limit_min: p.test?.time_limit_min ?? 40,
        min_words: 0,
        active: true,
        purpose: "progress",
        pass_threshold: 50,
        transfer_minutes: p.test?.transfer_minutes ?? 0,
        audio_play_once: p.test?.audio_play_once ?? false,
      } as never);

      // Lưu tư liệu trước để lấy id, rồi mới gắn câu hỏi vào đúng tư liệu.
      const passageIds: string[] = [];
      for (const [i, pg] of (p.passages ?? []).entries()) {
        const saved = await savePassage({
          test_id: test.id,
          kind: pg.kind,
          body: pg.body ?? null,
          media_url: pg.media_url ?? null,
          duration_sec: pg.duration_sec ?? null,
          sort_order: i,
        } as never);
        passageIds.push(saved.id);
      }

      for (const [i, q] of p.questions.entries()) {
        await saveQuestion({
          test_id: test.id,
          passage_id: q.passage_index != null && passageIds[q.passage_index] ? passageIds[q.passage_index] : null,
          sort_order: i,
          qtype: q.qtype,
          prompt: q.prompt.trim(),
          options: (q.options ?? []).map((o) => String(o).trim()).filter(Boolean),
          correct: normaliseCorrect(q),
          points: q.points ?? 1,
          max_words: q.max_words ?? null,
          select_count: q.select_count ?? null,
        } as never);
      }

      await markTestImportApplied(draft.id, test.id);
      setDone({ testId: test.id, name: p.topic_name });
      setOpenId(null);
      drafts.reload();
    } catch (e) {
      setErr(formatError(e));
    } finally {
      setBusy(false);
    }
  }

  async function discard(draft: TestImportDraft) {
    setBusy(true);
    try {
      await discardTestImportDraft(draft.id);
      setOpenId(null);
      drafts.reload();
    } catch (e) {
      setErr(formatError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        eyebrow="Soạn đề"
        title="Nhập đề bằng AI"
        subtitle="Bot bóc đề từ file gửi về đây. Soát xong bấm tạo đề — AI không tự tạo đề."
        stats={[
          { label: "Chờ duyệt", value: String(list.filter((d) => d.status === "suggested").length) },
          {
            label: "Bóc hỏng",
            value: String(list.filter((d) => d.status === "error").length),
            urgent: list.some((d) => d.status === "error"),
          },
        ]}
        statsAriaLabel="Tình trạng bản nháp"
      />

      {done && (
        <div className="card ai-done">
          <p>
            Đã tạo đề <strong>{done.name}</strong>. Chủ đề đang <strong>ẩn</strong> — bật trong trang Chủ đề khi muốn
            học viên thấy.
          </p>
          <Link className="btn" to={`/admin/tests/${done.testId}`}>
            Mở trang soạn đề
          </Link>
        </div>
      )}

      {err && <ErrorBox msg={err} />}
      {drafts.loading && <Spinner />}
      {drafts.error && <ErrorBox msg={formatError(drafts.error)} />}

      {!drafts.loading && list.length === 0 && (
        <div className="card empty-state">
          <p>Chưa có bản nháp nào. Bot gửi đề về thì nó hiện ở đây.</p>
        </div>
      )}

      <div className="ai-draft-list">
        {list.map((d) => {
          const p = d.payload as TestImportPayload | null;
          const isOpen = d.id === openId;
          return (
            <div key={d.id} className={`card ai-draft ${d.status === "error" ? "bad" : ""}`}>
              <div className="ai-draft-head">
                <div>
                  <strong>{p?.topic_name || d.source_name || "(không tên)"}</strong>
                  <p className="muted small">
                    {d.source_name ? `${d.source_name} · ` : ""}
                    {new Date(d.created_at).toLocaleString("vi-VN")}
                    {p ? ` · ${skillLabel(p.skill as never)} · ${p.questions?.length ?? 0} câu` : ""}
                  </p>
                </div>
                <div className="ai-draft-actions">
                  {d.status === "suggested" && (
                    <button className="btn" onClick={() => setOpenId(isOpen ? null : d.id)}>
                      {isOpen ? "Đóng" : "Xem trước"}
                    </button>
                  )}
                  <button className="btn ghost" disabled={busy} onClick={() => void discard(d)}>
                    Bỏ
                  </button>
                </div>
              </div>

              {d.status === "error" && <ErrorBox msg={d.error ?? "Bóc đề thất bại."} />}

              {isOpen && p && (
                <div className="ai-draft-body">
                  {issues.length > 0 && (
                    <ul className="ai-issues">
                      {issues.map((it, i) => (
                        <li key={i} className={it.level}>
                          {it.question ? <b>Câu {it.question}: </b> : null}
                          {it.message}
                        </li>
                      ))}
                    </ul>
                  )}

                  <table className="ai-q-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Loại</th>
                        <th>Đề bài</th>
                        <th>Đáp án</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(p.questions ?? []).map((q, i) => (
                        <tr key={i}>
                          <td>{i + 1}</td>
                          <td>{QTYPE_LABEL[q.qtype] ?? q.qtype}</td>
                          <td>{q.prompt}</td>
                          <td>{[normaliseCorrect(q)].flat().join(" / ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="ai-draft-foot">
                    {errorCount > 0 ? (
                      <p className="ai-blocked">
                        Còn {errorCount} lỗi phải sửa ở file gốc rồi cho bot bóc lại. Tạo đề với lỗi này thì đề sẽ chấm
                        sai.
                      </p>
                    ) : (
                      <p className="muted">Soát xong thì bấm tạo. Chủ đề tạo ra để ẩn, học viên chưa thấy.</p>
                    )}
                    <button className="btn primary" disabled={busy || errorCount > 0} onClick={() => void apply(d, p)}>
                      {busy ? "Đang tạo…" : `Tạo đề ${p.questions?.length ?? 0} câu`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
