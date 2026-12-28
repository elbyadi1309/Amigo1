import { useCallback, useEffect, useState } from "react";
import { Download, Globe, LogOut, RefreshCw, ShieldCheck, Trash2, User, X } from "lucide-react";
import type { AppLang, I18nCopy } from "../types";
import { OPEN_PROFILE_EVENT } from "../utils/smartGuardPin";

interface SettingsModalProps {
  open: boolean;
  lang: AppLang;
  copy: I18nCopy;
  userEmail?: string;
  onSignOut?: () => void;
  onClose: () => void;
  onToggleLang: () => void;
  onExportBackup: () => void;
  onClearChat: () => void;
}

interface GitHubStatus {
  configured: boolean;
  repo: string | null;
  branch: string;
}

export function SettingsModal({
  open,
  lang,
  copy,
  userEmail,
  onSignOut,
  onClose,
  onToggleLang,
  onExportBackup,
  onClearChat,
}: SettingsModalProps) {
  const [ghStatus, setGhStatus] = useState<GitHubStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const checkGitHubStatus = useCallback(async () => {
    setChecking(true);
    try {
      const resp = await fetch("/api/github/status");
      if (resp.ok) {
        const data = (await resp.json()) as GitHubStatus;
        setGhStatus(data);
      } else {
        setGhStatus({ configured: false, repo: null, branch: "main" });
      }
    } catch {
      setGhStatus({ configured: false, repo: null, branch: "main" });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      checkGitHubStatus();
    }
  }, [open, checkGitHubStatus]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={copy.settingsTitle}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl animate-fade-up"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-blue-700 text-white">
          <h2 className="text-base font-semibold">
            {copy.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="p-2 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Language */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-700">{copy.settingsLanguage}</span>
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors min-h-[38px]"
            >
              <Globe className="w-3.5 h-3.5 text-blue-700" />
              <span>{lang === "ar" ? "Français" : "العربية"}</span>
            </button>
          </div>

          {/* Account Profile & Smart Guard */}
          <div className="pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                onClose();
                window.dispatchEvent(new CustomEvent(OPEN_PROFILE_EVENT));
              }}
              className="w-full inline-flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg transition-colors min-h-[44px]"
            >
              <span className="inline-flex items-center gap-2.5">
                <User className="w-4 h-4 text-blue-700 shrink-0" />
                <span>
                  {lang === "fr"
                    ? "Profil & Garde intelligent"
                    : "الصفحة الشخصية والحارس الذكي"}
                </span>
              </span>
              <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
            </button>
          </div>

          {/* Local Data Controls */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <span className="text-xs font-medium text-slate-500 block">
              {copy.settingsDataTitle}
            </span>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="w-full inline-flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors min-h-[42px]"
              >
                <span>{copy.exportBackup}</span>
                <Download className="w-4 h-4 text-blue-700 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearChat();
                  onClose();
                }}
                className="w-full inline-flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-slate-700 hover:text-red-700 bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-lg transition-colors min-h-[42px]"
              >
                <span>{copy.clearChatBtn}</span>
                <Trash2 className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Optional GitHub Connection Status (no browser token input) */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {copy.githubOptionalTitle}
              </span>
              <span
                className={`text-xs font-medium ${
                  ghStatus?.configured ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                {ghStatus?.configured
                  ? copy.githubConnected
                  : copy.githubNotConnected}
              </span>
            </div>

            {ghStatus?.configured && ghStatus.repo && (
              <p className="text-xs font-mono text-slate-700">
                {ghStatus.repo} · {ghStatus.branch}
              </p>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              {copy.githubSafeNote}
            </p>

            <button
              type="button"
              disabled={checking}
              onClick={checkGitHubStatus}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors min-h-[36px] disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`}
              />
              <span>{copy.checkStatus}</span>
            </button>
          </div>

          {/* Google Account Sign Out */}
          {onSignOut && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              {userEmail && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    {lang === "fr" ? "Compte Google" : "حساب جوجل"}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-slate-800 truncate max-w-[220px]"
                  >
                    {userEmail}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors min-h-[42px]"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>
                  {lang === "fr" ? "Se déconnecter" : "تسجيل الخروج"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
