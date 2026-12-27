// Câu "Choose TWO letters A-E": chọn đúng số đáp án đề yêu cầu.
// Chọn đủ rồi thì các ô còn lại mờ đi, không bấm thêm được — thay vì để học
// viên chọn thừa rồi bị tính sai mà không hiểu vì sao.
export default function MultiChoice({
  options,
  value,
  selectCount,
  disabled,
  onChange,
}: {
  options: string[];
  value: string[];
  selectCount?: number | null;
  disabled?: boolean;
  onChange: (v: string[]) => void;
}) {
  const full = Boolean(selectCount && value.length >= selectCount);

  function toggle(o: string) {
    if (value.includes(o)) onChange(value.filter((x) => x !== o));
    else if (!full) onChange([...value, o]);
  }

  return (
    <>
      {selectCount ? (
        <p className={`v2-selcount ${value.length === selectCount ? "ok" : ""}`}>
          Chọn đúng {selectCount} đáp án — đã chọn {value.length}/{selectCount}
        </p>
      ) : null}
      <div className="options">
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <label key={o} className={`opt ${!on && full ? "muted-opt" : ""}`}>
              <input type="checkbox" checked={on} disabled={disabled || (!on && full)} onChange={() => toggle(o)} />
              <span>{o}</span>
            </label>
          );
        })}
      </div>
    </>
  );
}
