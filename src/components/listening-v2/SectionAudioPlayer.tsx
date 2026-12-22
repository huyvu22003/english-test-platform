// Thanh audio cho phòng thi Nghe v2 — nghiêm ngặt kiểu thi thật:
// mỗi section bấm Bắt đầu riêng, chạy liền một mạch, KHÔNG pause, KHÔNG tua,
// hết section thì khoá lại. Tải lại trang không nghe lại được section đã chạy.
//
// Đây là BẢN RIÊNG của v2 — cố ý không sửa ExamAudioBar đang phục vụ bài thi
// hiện tại, để thử nghiệm không ảnh hưởng gì tới đề đang chạy.
import { useCallback, useEffect, useRef, useState } from "react";
import { fmtTime } from "../../lib/utils";

export type SectionState = "idle" | "playing" | "done";

interface Props {
  src: string;
  /** Khoá nhớ tiến độ qua lần tải lại — thường là `${testId}:${passageId}`. */
  storageKey: string;
  index: number;
  total: number;
  secondsLeft: number | null;
  onStateChange?: (s: SectionState) => void;
  onEnded?: () => void;
}

function readDone(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === "done";
  } catch {
    return false;
  }
}

function markDone(key: string) {
  try {
    sessionStorage.setItem(key, "done");
  } catch {
    /* chế độ riêng tư: bỏ qua, chỉ mất khả năng chống tải-lại */
  }
}

export default function SectionAudioPlayer({
  src,
  storageKey,
  index,
  total,
  secondsLeft,
  onStateChange,
  onEnded,
}: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const key = `nghe-v2:${storageKey}`;
  const [state, setState] = useState<SectionState>(() => (readDone(key) ? "done" : "idle"));
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  const update = useCallback(
    (s: SectionState) => {
      setState(s);
      onStateChange?.(s);
    },
    [onStateChange],
  );

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => setTime(el.currentTime);
    const onMeta = () => setDuration(el.duration || 0);
    const finish = () => {
      markDone(key);
      update("done");
      onEnded?.();
    };
    // Không cho tua: kéo đi đâu cũng trả về đúng vị trí đang phát.
    const guard = () => {
      if (state === "playing" && Math.abs(el.currentTime - time) > 1.5) el.currentTime = time;
    };
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", finish);
    el.addEventListener("seeking", guard);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", finish);
      el.removeEventListener("seeking", guard);
    };
  }, [key, onEnded, state, time, update]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.volume = volume;
  }, [volume]);

  function start() {
    const el = audioRef.current;
    if (!el || state !== "idle") return;
    update("playing");
    void el.play().catch(() => update("idle"));
  }

  const pct = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <div className={`v2bar v2bar-${state}`}>
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
      />

      <span className="v2bar-sec">
        Section {index + 1}/{total}
      </span>

      {state === "idle" && (
        <button type="button" className="btn primary v2bar-start" onClick={start}>
          ▶ Bắt đầu Section {index + 1}
        </button>
      )}

      {state === "playing" && (
        <>
          <span className="v2bar-live">
            <span className="v2bar-dot" /> Đang phát
          </span>
          <div className="v2bar-track">
            <span className="v2bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="v2bar-time">
            {fmtTime(Math.floor(time))} / {fmtTime(Math.floor(duration))}
          </span>
        </>
      )}

      {state === "done" && <span className="v2bar-done">✓ Đã phát xong — không nghe lại được</span>}

      {state !== "done" && (
        <label className="v2bar-vol" title="Âm lượng">
          <span aria-hidden="true">🔊</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Âm lượng"
          />
        </label>
      )}

      {secondsLeft != null && (
        <span className={`v2bar-timer ${secondsLeft < 60 ? "danger" : ""}`}>⏱ {fmtTime(secondsLeft)}</span>
      )}
    </div>
  );
}
