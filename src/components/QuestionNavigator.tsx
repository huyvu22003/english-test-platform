// Dãy số câu sticky đáy màn: nhảy tới câu, thấy câu nào đã làm/đang xem/đánh dấu,
// kèm tiến độ và nút Nộp bài.
interface Props {
  total: number;
  answered: boolean[];
  flagged: Set<number>;
  current: number;
  label?: string;
  submitting: boolean;
  onJump: (index: number) => void;
  onToggleFlag: (index: number) => void;
  onSubmit: () => void;
}

export default function QuestionNavigator({
  total,
  answered,
  flagged,
  current,
  label,
  submitting,
  onJump,
  onToggleFlag,
  onSubmit,
}: Props) {
  const doneCount = answered.filter(Boolean).length;
  const pct = total > 0 ? (doneCount / total) * 100 : 0;

  return (
    <div className="qnav">
      <div className="qnav-top">
        <span className="qnav-label">{label}</span>
        <div className="qnav-progress" aria-label={`Đã làm ${doneCount} trên ${total} câu`}>
          <span className="qnav-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="qnav-count">
          {doneCount}/{total}
        </span>
      </div>

      <div className="qnav-bottom">
        <button
          type="button"
          className={`qnav-flag ${flagged.has(current) ? "on" : ""}`}
          onClick={() => onToggleFlag(current)}
          title="Đánh dấu câu này để xem lại"
          aria-pressed={flagged.has(current)}
        >
          ⚑
        </button>

        <div className="qnav-chips" role="list">
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              role="listitem"
              className={[
                "qnav-chip",
                answered[i] ? "done" : "",
                i === current ? "current" : "",
                flagged.has(i) ? "flagged" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onJump(i)}
              aria-current={i === current ? "true" : undefined}
              aria-label={`Câu ${i + 1}${answered[i] ? " — đã làm" : ""}${flagged.has(i) ? " — đã đánh dấu" : ""}`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <button className="btn primary qnav-submit" disabled={submitting} onClick={onSubmit}>
          {submitting ? "Đang nộp…" : "Nộp bài"}
        </button>
      </div>
    </div>
  );
}
