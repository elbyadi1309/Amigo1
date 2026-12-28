import React, { useCallback, useRef, useState } from "react";
import type { AppLang } from "../types";

interface PatternLockPadProps {
  mode: "set" | "verify";
  lang: AppLang;
  error?: string;
  onClearError?: () => void;
  onComplete: (patternStr: string) => void | Promise<void>;
}

const NODE_COORDS: Record<number, { x: number; y: number }> = {
  0: { x: 40, y: 40 },
  1: { x: 120, y: 40 },
  2: { x: 200, y: 40 },
  3: { x: 40, y: 120 },
  4: { x: 120, y: 120 },
  5: { x: 200, y: 120 },
  6: { x: 40, y: 200 },
  7: { x: 120, y: 200 },
  8: { x: 200, y: 200 },
};

const NODE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function PatternLockPad({
  mode,
  lang,
  error,
  onClearError,
  onComplete,
}: PatternLockPadProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [hint, setHint] = useState("");

  const getSvgCoords = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 240,
      y: ((clientY - rect.top) / rect.height) * 240,
    };
  }, []);

  const findHitNode = useCallback((x: number, y: number): number | null => {
    for (const idx of NODE_INDICES) {
      const node = NODE_COORDS[idx];
      const dx = x - node.x;
      const dy = y - node.y;
      if (Math.hypot(dx, dy) <= 28) {
        return idx;
      }
    }
    return null;
  }, []);

  const addNodeIfMissing = useCallback(
    (idx: number) => {
      setSelected((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
      setHint("");
      onClearError?.();
    },
    [onClearError]
  );

  const finishStroke = useCallback(
    (nodes: number[]) => {
      setDragging(false);
      setPointerPos(null);
      if (nodes.length === 0) return;
      if (nodes.length < 4) {
        setHint(
          lang === "fr"
            ? "Reliez au moins 4 points."
            : "اربط بين 4 نقاط على الأقل."
        );
        setSelected([]);
        return;
      }
      const patternStr = nodes.join("-");
      setSelected([]);
      void onComplete(patternStr);
    },
    [lang, onComplete]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    setDragging(true);
    setPointerPos(coords);
    setHint("");
    onClearError?.();
    const hit = findHitNode(coords.x, coords.y);
    if (hit !== null) {
      setSelected([hit]);
    } else {
      setSelected([]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    setPointerPos(coords);
    const hit = findHitNode(coords.x, coords.y);
    if (hit !== null) {
      addNodeIfMissing(hit);
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    finishStroke(selected);
  };

  const lineColor = error ? "#DC2626" : "#1D4ED8";
  const subtitle =
    mode === "set"
      ? lang === "fr"
        ? "Dessinez un schéma reliant au moins 4 points"
        : "ارسم نمطاً يربط بين 4 نقاط على الأقل"
      : lang === "fr"
        ? "Tracez votre schéma pour continuer"
        : "ارسم نمط القفل للمتابعة";

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <p className="text-xs text-slate-600 text-center">{subtitle}</p>

      <div
        className={`rounded-2xl border bg-slate-50 p-2 transition-colors ${
          error ? "border-red-400" : "border-slate-300"
        }`}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 240 240"
          className="w-60 h-60 touch-none cursor-crosshair"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="application"
          aria-label={subtitle}
        >
          {/* Connected line segments */}
          {selected.slice(0, -1).map((fromIdx, i) => {
            const toIdx = selected[i + 1];
            const from = NODE_COORDS[fromIdx];
            const to = NODE_COORDS[toIdx];
            return (
              <line
                key={`${fromIdx}-${toIdx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={lineColor}
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.9"
              />
            );
          })}

          {/* Trailing drag segment */}
          {dragging && pointerPos && selected.length > 0 && (
            <line
              x1={NODE_COORDS[selected[selected.length - 1]].x}
              y1={NODE_COORDS[selected[selected.length - 1]].y}
              x2={pointerPos.x}
              y2={pointerPos.y}
              stroke={lineColor}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.45"
            />
          )}

          {/* 3x3 Nodes */}
          {NODE_INDICES.map((idx) => {
            const { x, y } = NODE_COORDS[idx];
            const active = selected.includes(idx);
            return (
              <g key={idx}>
                <circle
                  cx={x}
                  cy={y}
                  r={active ? 20 : 16}
                  fill={active ? (error ? "rgba(220,38,38,0.12)" : "rgba(29,78,216,0.12)") : "#FFFFFF"}
                  stroke={active ? lineColor : "#CBD5E1"}
                  strokeWidth={active ? 2 : 1.5}
                />
                <circle
                  cx={x}
                  cy={y}
                  r={active ? 6.5 : 4.5}
                  fill={active ? lineColor : "#64748B"}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {(error || hint) && (
        <p className="text-xs text-red-600 text-center min-h-[16px]">
          {error || hint}
        </p>
      )}
    </div>
  );
}
