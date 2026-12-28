import { useEffect, useRef, useState } from "react";
import { Lock, Shield, ShieldCheck, ShieldOff } from "lucide-react";
import type { AppLang } from "../types";
import {
  CONFIRM_DISABLE_GUARD_EVENT,
  GUARD_PIN_UPDATED_EVENT,
  LOCK_SMART_GUARD_NOW_EVENT,
  OPEN_SMART_GUARD_SETTINGS_EVENT,
  loadGuardConfig,
  type GuardConfig,
} from "../utils/smartGuardPin";

interface SmartGuardHeaderControlProps {
  lang: AppLang;
  appName?: string;
  align?: "start" | "end";
}

export function SmartGuardHeaderControl({
  lang,
  appName = "AMIGO1",
  align = "end",
}: SmartGuardHeaderControlProps) {
  const [cfg, setCfg] = useState<GuardConfig>(() => loadGuardConfig());
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setCfg(loadGuardConfig());
    window.addEventListener(GUARD_PIN_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(GUARD_PIN_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded]);

  const statusText = cfg.enabled
    ? lang === "fr"
      ? "Activé"
      : "مفعّل"
    : lang === "fr"
      ? "Désactivé"
      : "معطّل";

  const handleLockScreen = () => {
    setExpanded(false);
    window.dispatchEvent(new CustomEvent(LOCK_SMART_GUARD_NOW_EVENT));
  };

  const handleActivateGuard = () => {
    setExpanded(false);
    window.dispatchEvent(new CustomEvent(OPEN_SMART_GUARD_SETTINGS_EVENT));
  };

  const handleDisableGuard = () => {
    setExpanded(false);
    if (cfg.enabled) {
      window.dispatchEvent(new CustomEvent(CONFIRM_DISABLE_GUARD_EVENT));
    } else {
      window.dispatchEvent(new CustomEvent(OPEN_SMART_GUARD_SETTINGS_EVENT));
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label={`${appName} — ${
          lang === "fr" ? "Garde du téléphone" : "حارس الهاتف"
        } (${statusText})`}
        title={`${lang === "fr" ? "Garde du téléphone" : "حارس الهاتف"} — ${statusText}`}
        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-xl border transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
          cfg.enabled
            ? "bg-emerald-600 border-emerald-400/60 text-white hover:bg-emerald-500"
            : "bg-white/15 border-white/25 text-white hover:bg-white/25"
        }`}
      >
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">
          {cfg.enabled
            ? lang === "fr"
              ? "Garde actif"
              : "الحارس مفعّل"
            : lang === "fr"
              ? "Garde"
              : "الحارس"}
        </span>
      </button>

      {expanded && (
        <div
          className={`fixed sm:absolute top-16 sm:top-auto sm:mt-2 inset-x-3 sm:inset-x-auto ${
            align === "start" ? "sm:start-0" : "sm:end-0"
          } sm:w-[360px] z-[80] rounded-2xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden grid grid-cols-4 divide-x divide-slate-700/60 rtl:divide-x-reverse animate-fade-up`}
        >
          {/* 1. Fermer écran / قفل الشاشة */}
          <button
            type="button"
            onClick={handleLockScreen}
            className="flex flex-col items-center justify-center gap-1 px-2 py-3 text-center bg-[#0F172A] hover:bg-slate-800/90 transition-colors min-h-[68px]"
          >
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-[11px] font-bold text-amber-400 leading-tight">
              {lang === "fr" ? "Fermer" : "قفل"}
            </span>
            <span className="text-[10px] text-amber-300/90 leading-tight">
              {lang === "fr" ? "écran" : "الشاشة"}
            </span>
          </button>

          {/* 2. État garde / حالة الحارس */}
          <button
            type="button"
            onClick={handleActivateGuard}
            className="flex flex-col items-center justify-center gap-1 px-2 py-3 text-center bg-[#152033] hover:bg-slate-800 transition-colors min-h-[68px]"
          >
            {cfg.enabled ? (
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <ShieldOff className="w-4 h-4 text-slate-300 shrink-0" />
            )}
            <span className="text-[11px] font-semibold text-white leading-tight">
              {statusText}
            </span>
            <span className="text-[10px] text-slate-300 leading-tight">
              {lang === "fr" ? "État garde" : "حالة الحارس"}
            </span>
          </button>

          {/* 3. Activer la garde / تفعيل الحارس */}
          <button
            type="button"
            onClick={handleActivateGuard}
            className="flex flex-col items-center justify-center gap-1 px-2 py-3 text-center bg-emerald-700 hover:bg-emerald-600 transition-colors min-h-[68px]"
          >
            <ShieldCheck className="w-4 h-4 text-white shrink-0" />
            <span className="text-[11px] font-bold text-white leading-tight">
              {lang === "fr" ? "Activer" : "تفعيل"}
            </span>
            <span className="text-[10px] text-emerald-100 leading-tight">
              {lang === "fr" ? "la garde" : "الحارس"}
            </span>
          </button>

          {/* 4. Désactiver la garde / تعطيل الحارس */}
          <button
            type="button"
            onClick={handleDisableGuard}
            className="flex flex-col items-center justify-center gap-1 px-2 py-3 text-center bg-rose-900 hover:bg-rose-800 transition-colors min-h-[68px]"
          >
            <ShieldOff className="w-4 h-4 text-rose-100 shrink-0" />
            <span className="text-[11px] font-bold text-white leading-tight">
              {lang === "fr" ? "Désactiver" : "تعطيل"}
            </span>
            <span className="text-[10px] text-rose-100 leading-tight">
              {lang === "fr" ? "la garde" : "الحارس"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
