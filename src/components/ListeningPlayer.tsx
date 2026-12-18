// Player nghe có transcript canh giờ: highlight câu đang phát, click câu để tua,
// lặp 1 câu (A-B), đổi tốc độ, tua ±5s, phím tắt.
// Nếu section chưa được canh giờ (chưa có cues) -> vẫn hiện transcript thô, không sync.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtTime } from "../lib/utils";
import type { TranscriptCue } from "../lib/types";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5] as const;
const SKIP_SEC = 5;

interface Props {
  src: string;
  cues: TranscriptCue[];
  rawTranscript?: string | null;
  title?: string;
}

export default function ListeningPlayer({ src, cues, rawTranscript, title }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [loopIndex, setLoopIndex] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);

  const hasCues = cues.length > 0;

  const activeIndex = useMemo(() => {
    if (!hasCues) return -1;
    for (let i = 0; i < cues.length; i++) {
      if (time >= cues[i].start && time < cues[i].end) return i;
    }
    return -1;
  }, [cues, time, hasCues]);

  // ----- điều khiển -----
  const seekTo = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(sec, el.duration || sec));
    setTime(el.currentTime);
  }, []);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  }, []);

  const skip = useCallback(
    (delta: number) => {
      const el = audioRef.current;
      if (!el) return;
      seekTo(el.currentTime + delta);
    },
    [seekTo],
  );

  const playCue = useCallback(
    (i: number) => {
      const cue = cues[i];
      if (!cue) return;
      seekTo(cue.start);
      const el = audioRef.current;
      if (el?.paused) void el.play();
    },
    [cues, seekTo],
  );

  const jumpCue = useCallback(
    (delta: number) => {
      if (!hasCues) return;
      const base = activeIndex >= 0 ? activeIndex : 0;
      const next = Math.max(0, Math.min(base + delta, cues.length - 1));
      playCue(next);
    },
    [activeIndex, cues.length, hasCues, playCue],
  );

  const toggleLoop = useCallback(() => {
    if (!hasCues) return;
    setLoopIndex((cur) => {
      if (cur !== null) return null;
      return activeIndex >= 0 ? activeIndex : null;
    });
  }, [activeIndex, hasCues]);

  // ----- audio events -----
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => {
      setTime(el.currentTime);
      if (loopIndex !== null) {
        const cue = cues[loopIndex];
        if (cue && el.currentTime >= cue.end) {
          el.currentTime = cue.start;
        }
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMeta = () => setDuration(el.duration || 0);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("loadedmetadata", onMeta);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("loadedmetadata", onMeta);
    };
  }, [cues, loopIndex]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.playbackRate = rate;
  }, [rate]);

  // cuộn transcript theo câu đang phát
  useEffect(() => {
    if (!autoScroll || !showTranscript) return;
    activeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex, autoScroll, showTranscript]);

  // phím tắt (bỏ qua khi đang gõ trong input)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (t?.isContentEditable) return;
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          e.preventDefault();
          skip(-SKIP_SEC);
          break;
        case "ArrowRight":
          e.preventDefault();
          skip(SKIP_SEC);
          break;
        case "ArrowUp":
          e.preventDefault();
          jumpCue(-1);
          break;
        case "ArrowDown":
          e.preventDefault();
          jumpCue(1);
          break;
        case "l":
        case "L":
          e.preventDefault();
          toggleLoop();
          break;
        default:
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, skip, jumpCue, toggleLoop]);

  const pct = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <div className="lp">
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="lp-bar">
        <button
          type="button"
          className="lp-play"
          onClick={togglePlay}
          aria-label={playing ? "Tạm dừng" : "Phát"}
          title={playing ? "Tạm dừng (Space)" : "Phát (Space)"}
        >
          {playing ? "⏸" : "▶"}
        </button>

        <button type="button" className="lp-ctl" onClick={() => skip(-SKIP_SEC)} title="Lùi 5 giây (←)">
          ↺5
        </button>
        <button type="button" className="lp-ctl" onClick={() => skip(SKIP_SEC)} title="Tiến 5 giây (→)">
          5↻
        </button>

        <div className="lp-seek-wrap">
          <input
            className="lp-seek"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Thanh tua audio"
            style={{ backgroundSize: `${pct}% 100%` }}
          />
          <span className="lp-time">
            {fmtTime(Math.floor(time))} / {fmtTime(Math.floor(duration))}
          </span>
        </div>

        <label className="lp-speed">
          <span className="muted small">Tốc độ</span>
          <select value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Tốc độ phát">
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={`lp-ctl ${loopIndex !== null ? "on" : ""}`}
          onClick={toggleLoop}
          disabled={!hasCues}
          title={hasCues ? "Lặp câu đang phát (L)" : "Cần transcript đã canh giờ"}
        >
          🔁 Lặp câu
        </button>
      </div>

      <div className="lp-transcript-head">
        <strong>{title ?? "Transcript"}</strong>
        <div className="lp-transcript-actions">
          {hasCues && (
            <label className="check small">
              <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
              <span>Tự cuộn</span>
            </label>
          )}
          <button type="button" className="btn ghost small" onClick={() => setShowTranscript((v) => !v)}>
            {showTranscript ? "Ẩn transcript" : "Hiện transcript"}
          </button>
        </div>
      </div>

      {showTranscript &&
        (hasCues ? (
          <ol className="lp-cues">
            {cues.map((c, i) => (
              <li key={c.i ?? i}>
                <button
                  type="button"
                  ref={i === activeIndex ? activeRef : undefined}
                  className={`lp-cue ${i === activeIndex ? "active" : ""} ${loopIndex === i ? "looping" : ""}`}
                  onClick={() => playCue(i)}
                  title="Bấm để nghe lại câu này"
                >
                  <span className="lp-cue-time">{fmtTime(Math.floor(c.start))}</span>
                  <span className="lp-cue-text">{c.text}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <div className="lp-raw">
            {rawTranscript ? (
              <>
                <p className="muted small">
                  Transcript chưa được canh giờ nên chưa bám theo audio. Vẫn đọc được bình thường.
                </p>
                <p className="prewrap">{rawTranscript}</p>
              </>
            ) : (
              <p className="muted small">Bài nghe này chưa có transcript.</p>
            )}
          </div>
        ))}

      <p className="muted small lp-hints">
        Phím tắt: <kbd>Space</kbd> phát/dừng · <kbd>←</kbd>/<kbd>→</kbd> ±5s · <kbd>↑</kbd>/<kbd>↓</kbd> câu trước/sau ·{" "}
        <kbd>L</kbd> lặp câu
      </p>
    </div>
  );
}
