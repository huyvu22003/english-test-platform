// Chọn chữ cái cho câu label bản đồ (A, B, C… ứng với vị trí đánh dấu trên sơ đồ).
// Dùng dãy nút vuông thay cho danh sách radio: 9 lựa chọn × 5 câu mà xếp dọc
// thì dài lê thê, nhất là trên điện thoại.
export default function LetterChoice({
  options,
  value,
  disabled,
  name,
  onChange,
}: {
  options: string[];
  value: string | undefined;
  disabled?: boolean;
  name: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="v2-letters" role="radiogroup" aria-label="Chọn đáp án">
      {options.map((o) => {
        const on = value === o;
        return (
          <label key={o} className={`v2-letter ${on ? "on" : ""}`}>
            <input type="radio" name={name} checked={on} disabled={disabled} onChange={() => onChange(o)} />
            <span>{o}</span>
          </label>
        );
      })}
    </div>
  );
}
