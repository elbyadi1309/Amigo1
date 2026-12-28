import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronsRight, Play } from "lucide-react";
import type { AppLang } from "../types";

interface TriangleSlideTrackProps {
  lang: AppLang;
  completed?: boolean;
  disabled?: boolean;
  onUnlock: () => void;
}

export function TriangleSlideTrack({
  lang,
  completed = false,
  disabled = false,
  onUnlock,
}: TriangleSlideTrackProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [progress, setProgress] = useState(completed ? 1 : 0);

  useEffect(() => {
    setProgress(completed ? 1 : 0);
  }, [completed]);

  const computeProgress = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const handleSize = 56;
    const maxTravel = Math.max(1, rect.width - handleSize - 8);
    // Always drag left-to-right physically for consistent muscle memory
    const raw = (clientX - rect.left - handleSize / 2 - 4) / maxTravel;
    return Math.min(1, Math.max(0, raw));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || completed) return;
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setProgress(computeProgress(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled || completed) return;
    const next = computeProgress(e.clientX);
    setProgress(next);
    if (next >= 0.88) {
      draggingRef.current = false;
      setProgress(1);
      onUnlock();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (progress >= 0.86) {
      setProgress(1);
      onUnlock();
    } else {
      setProgress(0);
    }
  };

  return (
    <div
      ref={trackRef}
      dir="ltr"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-[62px] rounded-2xl border select-none touch-none overflow-hidden flex items-center px-1.5 transition-colors ${
        completed
          ? "bg-emerald-950/70 border-emerald-500/60"
          : "bg-[#0A1320] border-emerald-700/40 cursor-grab active:cursor-grabbing"
      } ${disabled ? "opacity-50 pointer-events-none" : ""}`}
      role="slider"
      aria-label={lang === "fr" ? "Glisser le triangle" : "اسحب المثلث للفتح"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
    >
      {/* Trail fill */}
      <div
        className="absolute inset-y-0 left-0 bg-amber-400/20 pointer-events-none transition-all duration-75"
        style={{ width: `calc(${progress * 100}% + ${progress > 0 ? "18px" : "0px"})` }}
      />

      {/* Center prompt label */}
      <div className="absolute inset-0 flex items-center justify-center gap-2 pointer-events-none px-16">
        <span className="text-xs sm:text-sm font-semibold text-white truncate">
          {completed
            ? lang === "fr"
              ? "Triangle validé"
              : "تم فتح السحب"
            : lang === "fr"
              ? "Glissez le triangle"
              : "اسحب المثلث"}
        </span>
        {!completed && (
          <ChevronsRight className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
      </div>

      {/* Target dashed box on the right */}
      <div
        className={`ms-auto w-[50px] h-[50px] rounded-xl border-2 border-dashed flex items-center justify-center pointer-events-none transition-colors ${
          completed ? "border-emerald-400 bg-emerald-500/15" : "border-slate-500/70"
        }`}
      >
        <Play
          className={`w-5 h-5 ${
            completed ? "text-emerald-400 fill-emerald-400" : "text-slate-400"
          }`}
        />
      </div>

      {/* Draggable amber play triangle */}
      <div
        className={`absolute top-1.5 bottom-1.5 w-[52px] rounded-xl flex items-center justify-center shadow-lg transition-transform duration-75 ${
          completed ? "bg-emerald-500" : "bg-amber-400"
        }`}
        style={{
          left: `calc(6px + ${progress} * (100% - 64px))`,
        }}
      >
        <Play className="w-5 h-5 text-slate-950 fill-slate-950 ms-0.5" />
      </div>
    </div>
  );
}
