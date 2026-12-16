"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Segmented } from "../ui";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [plays, setPlays] = useState(0);
  const [rate, setRate] = useState("1");
  const [failed, setFailed] = useState(false);

  // Po odchodu na jinou stránku nesmí nahrávka hrát dál.
  useEffect(() => {
    const audio = ref.current;
    return () => audio?.pause();
  }, []);

  function toggle() {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setFailed(true));
    else audio.pause();
  }

  function seek(to: number) {
    if (!ref.current) return;
    ref.current.currentTime = Math.max(0, to);
    setTime(ref.current.currentTime);
  }

  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setPlays((n) => n + 1)}
        onError={() => setFailed(true)}
      />
      <div className="flex items-center gap-3">
        <button type="button" className="btn btn-pop !size-11 shrink-0 !p-0" onClick={toggle} aria-label={playing ? "Pauza" : "Přehrát"}>
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <input
          type="range"
          className="min-w-0 flex-1 accent-[var(--accent)]"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Pozice v nahrávce"
          aria-valuetext={`${clock(time)} z ${clock(duration)}`}
        />
        <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">
          {clock(time)} / {clock(duration)}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn" onClick={() => seek(time - 10)}>
          <RotateCcw className="size-4" /> 10 s
        </button>
        <Segmented
          value={rate}
          onChange={(v) => {
            setRate(v);
            if (ref.current) ref.current.playbackRate = Number(v);
          }}
          options={[
            { value: "0.8", label: "0,8×" },
            { value: "1", label: "1×" },
            { value: "1.2", label: "1,2×" },
          ]}
        />
        <span className="text-xs text-muted">
          {plays === 0 ? "U zkoušky uslyšíš nahrávku dvakrát." : `Doposlechnuto ${plays}×.`}
        </span>
      </div>
      {failed && <p className="mt-2 text-sm text-bad">Nahrávka se nenačetla. Obnov stránku a zkus to znovu.</p>}
    </div>
  );
}
