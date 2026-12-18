// Thanh audio sticky trên cùng khi làm bài Nghe.
// playOnce = chế độ thi: tự phát, KHÔNG tua, KHÔNG nghe lại, hết là thôi.
// Vị trí phát được ghi lại nên tải lại trang cũng không nghe lại từ đầu.
import { useEffect, useRef, useState } from "react";
import { fmtTime } from "../lib/utils";

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

interface Props {
  src: string;
  playOnce: boolean;
  /** Khóa riêng để nhớ tiến độ phát qua lần tải lại (thường là id đề/section). */
  storageKey: string;
  autoStart?: boolean;
  secondsLeft?: number | null;
}

interface PlayState {
  pos: number;
  ended: boolean;
}

function readState(key: string): PlayState | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as PlayState) : null;
  } catch {
    return null;
  }
}

function writeState(key: string, s: PlayState) {
  try {
    sessionStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* chế độ riêng tư / hết quota: bỏ qua, chỉ mất khả năng chống tải-lại */
  }
}

export default function ExamAudioBar({ src, playOnce, storageKey, autoStart = false, secondsLeft }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const key = `audio-progress:${storageKey}`;
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [ended, setEnded] = useState(() => (playOnce ? (readState(key)?.ended ?? false) : false));
  const maxReachedRef = useRef(0);

  // Khôi phục vị trí đã nghe (chống tải lại trang để nghe lại từ đầu).
  useEffect(() => {
    if (!playOnce) return;
    const saved = readState(key);
    if (saved && saved.pos > 0) {
      maxReachedRef.current = saved.pos;
      const el = audioRef.current;
      if (el) {
        const apply = () => {
          el.currentTime = Math.min(saved.pos, el.duration || saved.pos);
        };
        if (el.readyState >= 1) apply();
        else el.addEventListener("loadedmetadata", apply, { once: true });
      }
    }
  }, [key, playOnce]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => {
      setTime(el.currentTime);
      if (el.currentTime > maxReachedRef.current) maxReachedRef.current = el.currentTime;
      if (playOnce) writeState(key, { pos: maxReachedRef.current, ended: false });
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMeta = () => setDuration(el.duration || 0);
    const onEnded = () => {
      setEnded(true);
      setPlaying(false);
      if (playOnce) writeState(key, { pos: maxReachedRef.current, ended: true });
    };
    // Chặn tua lùi ở chế độ thi: kéo về mốc xa nhất đã nghe.
    const onSeeking = () => {
      if (!playOnce) return;
      if (el.currentTime < maxReachedRef.current - 0.6) {
        el.currentTime = maxReachedRef.current;
      }
    };
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnded);
    el.addEventListener("seeking", onSeeking);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("seeking", onSeeking);
    };
  }, [key, playOnce]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.playbackRate = playOnce ? 1 : rate;
  }, [rate, playOnce]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (!autoStart || ended) return;
    const el = audioRef.current;
    if (el) void el.play().catch(() => {});
  }, [autoStart, ended]);

  function toggle() {
    const el = audioRef.current;
    if (!el || ended) return;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  }

  const pct = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <div className="eab">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
      />

      <button
        type="button"
        className="eab-play"
        onClick={toggle}
        disabled={ended}
        aria-label={playing ? "Tạm dừng" : "Phát"}
        title={ended ? "Audio đã phát xong" : playing ? "Tạm dừng" : "Phát"}
      >
        {ended ? "✓" : playing ? "⏸" : "▶"}
      </button>

      <span className="eab-time">{fmtTime(Math.floor(time))}</span>

      <div className="eab-track" role="presentation">
        {playOnce ? (
          <div className="eab-bar" aria-label="Tiến độ audio">
            <span className="eab-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        ) : (
          <input
            className="eab-seek"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            onChange={(e) => {
              const el = audioRef.current;
              if (el) el.currentTime = Number(e.target.value);
            }}
            aria-label="Thanh tua audio"
            style={{ backgroundSize: `${pct}% 100%` }}
          />
        )}
      </div>

      <span className="eab-time">{fmtTime(Math.floor(duration))}</span>

      <label className="eab-vol" title="Âm lượng">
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

      {!playOnce && (
        <select
          className="eab-rate"
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          aria-label="Tốc độ phát"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      )}

      {playOnce && <span className="eab-once">Nghe 1 lần</span>}

      {secondsLeft != null && (
        <span className={`eab-timer ${secondsLeft < 60 ? "danger" : ""}`}>⏱ {fmtTime(secondsLeft)}</span>
      )}
    </div>
  );
}
