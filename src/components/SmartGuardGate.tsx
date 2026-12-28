import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  LockOpen,
  MapPin,
  ShieldCheck,
  Timer,
  UserCheck,
  X,
} from "lucide-react";
import type { AppLang } from "../types";
import {
  CONFIRM_DISABLE_GUARD_EVENT,
  GUARD_PIN_UPDATED_EVENT,
  LOCK_SMART_GUARD_NOW_EVENT,
  OPEN_PROFILE_EVENT,
  OPEN_SMART_GUARD_SETTINGS_EVENT,
  STORAGE_LOCK_DEADLINE_KEY,
  STORAGE_MANUAL_LOCK_KEY,
  clearSessionUnlockProof,
  emergencyResetGuard,
  extractPhoneLast3,
  extractPostalDigits,
  generateInstantCode,
  grantSessionUnlockProof,
  hasRegisteredPersonalPin,
  hasSavedPattern,
  isSessionUnlocked,
  loadAccountProfile,
  loadGuardConfig,
  normalizeDigits,
  saveAccountProfile,
  saveGuardConfig,
  saveGuardPattern,
  verifyGuardPattern,
  verifyPersonalPin,
  type GpsRadius,
  type GuardConfig,
  type InstantCodeDuration,
  type PinFormat,
} from "../utils/smartGuardPin";
import { PatternLockPad } from "./PatternLockPad";
import { TriangleSlideTrack } from "./TriangleSlideTrack";

interface SmartGuardGateProps {
  lang: AppLang;
  appName?: string;
  userName?: string;
  userPhone?: string;
  postalAddress?: string;
  children: React.ReactNode;
}

type ModalStep = "choice" | "configure" | "verify";
type PendingAction = "unlock" | "disable_guard" | null;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export function SmartGuardGate({
  lang,
  appName = "AMIGO1",
  userName = "",
  userPhone = "",
  postalAddress = "",
  children,
}: SmartGuardGateProps) {
  const [cfg, setCfg] = useState<GuardConfig>(() => loadGuardConfig());
  const [unlocked, setUnlocked] = useState<boolean>(() =>
    isSessionUnlocked(loadGuardConfig())
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<ModalStep>("choice");
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  // Configuration drafts synced with profile
  const [phoneDraft, setPhoneDraft] = useState(() => loadAccountProfile().phone);
  const [postalDraft, setPostalDraft] = useState(
    () =>
      loadAccountProfile().postalCode ||
      extractPostalDigits(undefined, loadAccountProfile().postalAddress)
  );
  const [gpsStatusMsg, setGpsStatusMsg] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);

  // Verification panel inputs
  const [phoneLast3Input, setPhoneLast3Input] = useState("");
  const [postalInput, setPostalInput] = useState("");
  const [instantCode, setInstantCode] = useState(() => generateInstantCode());
  const [instantSecondsLeft, setInstantSecondsLeft] = useState<number>(
    () => loadGuardConfig().instantCodeDuration || 30
  );
  const [instantCodeInput, setInstantCodeInput] = useState("");
  const [pinFormatInput, setPinFormatInput] = useState<PinFormat>(
    () => loadGuardConfig().pinFormat || "at_hash"
  );
  const [pinDigitsInput, setPinDigitsInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [postUnlockAutoLock, setPostUnlockAutoLock] = useState<number>(
    () => loadGuardConfig().autoLockMinutes
  );
  const [sliderDone, setSliderDone] = useState(false);
  const [showPatternPanel, setShowPatternPanel] = useState(false);
  const [patternSettingMode, setPatternSettingMode] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [nowTs, setNowTs] = useState(() => Date.now());

  const resetVerifyInputs = useCallback(() => {
    setPhoneLast3Input("");
    setPostalInput("");
    setInstantCodeInput("");
    setPinDigitsInput("");
    setShowPin(false);
    setSliderDone(false);
    setShowPatternPanel(false);
    setPatternSettingMode(false);
    setUnlockError("");
    const fresh = loadGuardConfig();
    setPinFormatInput(fresh.pinFormat || "at_hash");
    setPostUnlockAutoLock(fresh.autoLockMinutes);
    setInstantCode(generateInstantCode());
    setInstantSecondsLeft(fresh.instantCodeDuration || 30);
  }, []);

  // Sync drafts when profile changes externally
  useEffect(() => {
    setPhoneDraft(userPhone || loadAccountProfile().phone);
    setPostalDraft(
      loadAccountProfile().postalCode || extractPostalDigits(undefined, postalAddress)
    );
  }, [userPhone, postalAddress]);

  const lockoutSecondsLeft = Math.max(
    0,
    Math.ceil((cfg.lockoutUntil - nowTs) / 1000)
  );

  // Lockout countdown timer
  useEffect(() => {
    if (cfg.lockoutUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cfg.lockoutUntil]);

  // Live rotating 3-digit instant code timer when verification card is visible
  const showLockScreen = cfg.enabled && !unlocked;
  const verifyVisible = showLockScreen || (modalOpen && modalStep === "verify");

  useEffect(() => {
    if (!verifyVisible || !cfg.requireInstantCode) return;
    const duration = cfg.instantCodeDuration || 30;
    const timer = window.setInterval(() => {
      setInstantSecondsLeft((prev) => {
        if (prev <= 1) {
          setInstantCode(generateInstantCode());
          return duration;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verifyVisible, cfg.requireInstantCode, cfg.instantCodeDuration]);

  // Global Smart Guard events
  useEffect(() => {
    const syncConfig = () => {
      const latest = loadGuardConfig();
      setCfg(latest);
      setPinFormatInput(latest.pinFormat || "at_hash");
      setPostUnlockAutoLock(latest.autoLockMinutes);
      setUnlocked(latest.enabled ? isSessionUnlocked(latest) : true);
    };

    const onOpenSettings = () => {
      const latest = loadGuardConfig();
      const prof = loadAccountProfile();
      setCfg(latest);
      setPhoneDraft(prof.phone);
      setPostalDraft(
        prof.postalCode || extractPostalDigits(undefined, prof.postalAddress)
      );
      setGpsStatusMsg("");
      setPendingAction(null);
      resetVerifyInputs();
      setModalStep("choice");
      setModalOpen(true);
    };

    const onLockNow = () => {
      const latest = loadGuardConfig();
      if (!latest.enabled) {
        onOpenSettings();
        return;
      }
      clearSessionUnlockProof();
      try {
        localStorage.setItem(STORAGE_MANUAL_LOCK_KEY, "1");
      } catch {
        // ignore
      }
      setCfg(latest);
      setPendingAction("unlock");
      resetVerifyInputs();
      setModalStep("verify");
      setUnlocked(false);
    };

    const onConfirmDisable = () => {
      const latest = loadGuardConfig();
      if (!latest.enabled) return;
      setCfg(latest);
      setPendingAction("disable_guard");
      resetVerifyInputs();
      setModalStep("verify");
      setModalOpen(true);
    };

    window.addEventListener(GUARD_PIN_UPDATED_EVENT, syncConfig);
    window.addEventListener(OPEN_SMART_GUARD_SETTINGS_EVENT, onOpenSettings);
    window.addEventListener(LOCK_SMART_GUARD_NOW_EVENT, onLockNow);
    window.addEventListener(CONFIRM_DISABLE_GUARD_EVENT, onConfirmDisable);
    return () => {
      window.removeEventListener(GUARD_PIN_UPDATED_EVENT, syncConfig);
      window.removeEventListener(OPEN_SMART_GUARD_SETTINGS_EVENT, onOpenSettings);
      window.removeEventListener(LOCK_SMART_GUARD_NOW_EVENT, onLockNow);
      window.removeEventListener(CONFIRM_DISABLE_GUARD_EVENT, onConfirmDisable);
    };
  }, [resetVerifyInputs]);

  // Auto-lock polling
  useEffect(() => {
    if (!cfg.enabled || !unlocked || cfg.autoLockMinutes <= 0) return;
    const interval = window.setInterval(() => {
      if (!isSessionUnlocked(loadGuardConfig())) {
        setUnlocked(false);
        setPendingAction("unlock");
        resetVerifyInputs();
        setModalStep("verify");
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [cfg.enabled, cfg.autoLockMinutes, unlocked, resetVerifyInputs]);

  const registerFailedAttempt = (message: string) => {
    const nextFailed = cfg.failedAttempts + 1;
    const lockoutUntil =
      nextFailed >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
    const updated: GuardConfig = {
      ...cfg,
      failedAttempts: lockoutUntil ? 0 : nextFailed,
      lockoutUntil,
    };
    saveGuardConfig(updated, appName);
    setCfg(updated);
    setNowTs(Date.now());
    setSliderDone(false);
    setUnlockError(
      lockoutUntil
        ? lang === "fr"
          ? "Trop de tentatives. Réessayez dans 30 secondes."
          : "محاولات خاطئة متكررة. حاول مجدداً بعد 30 ثانية."
        : message
    );
  };

  const completeUnlock = (latestCfg: GuardConfig) => {
    if (pendingAction === "disable_guard") {
      const disabledCfg: GuardConfig = {
        ...latestCfg,
        enabled: false,
        failedAttempts: 0,
        lockoutUntil: 0,
        recoveryRequired: false,
      };
      saveGuardConfig(disabledCfg, appName);
      clearSessionUnlockProof();
      try {
        localStorage.removeItem(STORAGE_MANUAL_LOCK_KEY);
      } catch {
        // ignore
      }
      sessionStorage.removeItem(STORAGE_LOCK_DEADLINE_KEY);
      setCfg(disabledCfg);
      setPendingAction(null);
      resetVerifyInputs();
      setUnlocked(true);
      setModalOpen(false);
      window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
      return;
    }

    const cleanCfg: GuardConfig = {
      ...latestCfg,
      autoLockMinutes: postUnlockAutoLock,
      failedAttempts: 0,
      lockoutUntil: 0,
      recoveryRequired: false,
    };
    saveGuardConfig(cleanCfg, appName);
    grantSessionUnlockProof(cleanCfg.autoLockMinutes);
    setCfg(cleanCfg);
    setPendingAction(null);
    resetVerifyInputs();
    setUnlocked(true);
    setModalOpen(false);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
  };

  const persistConfigPartial = (patch: Partial<GuardConfig>) => {
    const next: GuardConfig = { ...cfg, ...patch };
    setCfg(next);
    saveGuardConfig(next, appName);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
  };

  const saveContactDrafts = (nextPhone: string, nextPostal: string) => {
    const prof = loadAccountProfile();
    saveAccountProfile({
      ...prof,
      phone: nextPhone.trim(),
      postalCode: nextPostal.trim(),
    });
  };

  const handleSetGpsSafeZone = () => {
    if (!navigator.geolocation) {
      setGpsStatusMsg(
        lang === "fr"
          ? "La géolocalisation n'est pas disponible."
          : "تحديد الموقع GPS غير متاح في هذا المتصفح."
      );
      return;
    }
    setGpsLoading(true);
    setGpsStatusMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        persistConfigPartial({
          gpsEnabled: true,
          gpsLat: pos.coords.latitude,
          gpsLng: pos.coords.longitude,
        });
        setGpsStatusMsg(
          lang === "fr"
            ? "Zone GPS sûre enregistrée."
            : "تم حفظ المنطقة الآمنة بنجاح."
        );
      },
      () => {
        setGpsLoading(false);
        setGpsStatusMsg(
          lang === "fr"
            ? "Autorisation GPS refusée ou indisponible."
            : "تعذّر الحصول على الموقع. يرجى السماح بصلاحية GPS."
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSkipGuard = () => {
    if (cfg.enabled) {
      setPendingAction("disable_guard");
      resetVerifyInputs();
      setModalStep("verify");
      return;
    }
    const next: GuardConfig = { ...cfg, enabled: false };
    saveGuardConfig(next, appName);
    clearSessionUnlockProof();
    try {
      localStorage.removeItem(STORAGE_MANUAL_LOCK_KEY);
    } catch {
      // ignore
    }
    setCfg(next);
    setUnlocked(true);
    setModalOpen(false);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
  };

  const handleActivatePreset = (mode: "young" | "seniors") => {
    saveContactDrafts(phoneDraft, postalDraft);
    const next: GuardConfig =
      mode === "seniors"
        ? {
            ...cfg,
            enabled: true,
            mode: "seniors",
            autoLockMinutes: 0,
            requirePersonalPin: false,
            requirePostalCode: false,
            requirePhoneLast3: false,
            requireInstantCode: false,
            requireSlider: true,
          }
        : {
            ...cfg,
            enabled: true,
            mode: "young",
            autoLockMinutes: 10,
            requirePersonalPin: hasRegisteredPersonalPin(cfg),
            requirePostalCode: Boolean(
              extractPostalDigits(postalDraft, postalAddress)
            ),
            requirePhoneLast3: Boolean(extractPhoneLast3(phoneDraft || userPhone)),
            requireInstantCode: true,
            requireSlider: true,
          };

    saveGuardConfig(next, appName);
    setCfg(next);
    setPostUnlockAutoLock(next.autoLockMinutes);
    grantSessionUnlockProof(next.autoLockMinutes);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));

    if (mode === "seniors" && !hasSavedPattern()) {
      setShowPatternPanel(true);
      setPatternSettingMode(true);
      setPendingAction(null);
      setModalStep("verify");
      return;
    }

    setUnlocked(true);
    setModalOpen(false);
  };

  const validateAndUnlock = async (): Promise<boolean> => {
    if (lockoutSecondsLeft > 0) return false;
    setUnlockError("");

    const latestCfg = loadGuardConfig();
    const prof = loadAccountProfile();
    const expectedPhoneLast3 = extractPhoneLast3(userPhone || prof.phone);
    const expectedPostal = extractPostalDigits(
      prof.postalCode,
      postalAddress || prof.postalAddress
    );

    if (latestCfg.requirePhoneLast3 && expectedPhoneLast3) {
      if (normalizeDigits(phoneLast3Input) !== expectedPhoneLast3) {
        registerFailedAttempt(
          lang === "fr"
            ? "Les 3 derniers chiffres du téléphone sont incorrects."
            : "آخر 3 أرقام من الهاتف غير صحيحة."
        );
        return false;
      }
    }

    if (latestCfg.requirePostalCode && expectedPostal) {
      if (normalizeDigits(postalInput) !== expectedPostal) {
        registerFailedAttempt(
          lang === "fr" ? "Code postal incorrect." : "الرمز البريدي غير صحيح."
        );
        return false;
      }
    }

    if (latestCfg.requireInstantCode) {
      if (normalizeDigits(instantCodeInput) !== instantCode) {
        registerFailedAttempt(
          lang === "fr"
            ? "Code instantané incorrect."
            : "الكود الفوري غير مطابق."
        );
        return false;
      }
    }

    if (latestCfg.requirePersonalPin && hasRegisteredPersonalPin(latestCfg)) {
      const ok = await verifyPersonalPin(
        latestCfg,
        pinDigitsInput,
        pinFormatInput
      );
      if (!ok) {
        registerFailedAttempt(
          lang === "fr"
            ? "Code personnel (@/#) incorrect."
            : "الكود الشخصي (@/#) غير صحيح."
        );
        return false;
      }
    }

    completeUnlock({ ...latestCfg, enabled: true });
    return true;
  };

  const handleEmergencyUnlock = () => {
    const reset = emergencyResetGuard(appName);
    setCfg(reset);
    setPendingAction(null);
    resetVerifyInputs();
    setUnlocked(true);
    setModalOpen(false);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
  };

  const renderModalHeader = (showBack: boolean, onBack?: () => void) => (
    <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-3">
      <div className="flex items-center gap-3 min-w-0">
        {showBack && onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={lang === "fr" ? "Retour" : "رجوع"}
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
          </button>
        )}
        <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 leading-tight truncate">
            {lang === "fr" ? "Garde du téléphone" : "حارس الهاتف"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {cfg.enabled
              ? lang === "fr"
                ? "Optionnel · Activé"
                : "اختياري · مفعّل"
              : lang === "fr"
                ? "Optionnel · Désactivé"
                : "اختياري · معطّل"}
          </p>
        </div>
      </div>

      {!showLockScreen && (
        <button
          type="button"
          onClick={() => {
            setModalOpen(false);
            setPendingAction(null);
            resetVerifyInputs();
          }}
          aria-label={lang === "fr" ? "Fermer" : "إغلاق"}
          className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );

  // Screenshot 1: Choice step
  const renderChoiceStep = () => (
    <div className="px-5 pb-6 pt-2 space-y-4">
      <p className="text-lg font-bold text-slate-900 leading-snug">
        {lang === "fr"
          ? "Souhaitez-vous activer la protection du téléphone ?"
          : "هل ترغب في تفعيل حماية الهاتف؟"}
      </p>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setModalStep("configure")}
          className="w-full flex items-center gap-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white p-4 text-start transition-colors shadow-sm"
        >
          <ShieldCheck className="w-6 h-6 shrink-0" />
          <div className="min-w-0">
            <p className="text-base font-bold">
              {lang === "fr" ? "Activer le garde" : "تفعيل الحارس"}
            </p>
            <p className="text-xs text-emerald-50 mt-0.5">
              {lang === "fr"
                ? "Configurer le verrouillage et la vérification"
                : "ضبط القفل ووسائل التحقق"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleSkipGuard}
          className="w-full flex items-center gap-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 p-4 text-start transition-colors"
        >
          <LockOpen className="w-6 h-6 text-slate-600 shrink-0" />
          <div className="min-w-0">
            <p className="text-base font-bold">
              {lang === "fr"
                ? "Ne pas utiliser le garde"
                : "عدم استخدام الحارس"}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {cfg.enabled
                ? lang === "fr"
                  ? "Vérification requise pour désactiver"
                  : "يتطلب التحقق قبل تعطيل الحارس الحالي"
                : lang === "fr"
                  ? "Garder l'application libre sans verrouillage"
                  : "إبقاء التطبيق مفتوحاً بدون قفل"}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  // Screenshots 3 & 4: Full Configuration Panel
  const renderConfigureStep = () => {
    const checkRows: {
      key: keyof Pick<
        GuardConfig,
        | "requirePostalCode"
        | "requirePhoneLast3"
        | "requireInstantCode"
        | "requirePersonalPin"
        | "requireSlider"
      >;
      label: string;
    }[] = [
      {
        key: "requirePostalCode",
        label: lang === "fr" ? "Code postal" : "الرمز البريدي",
      },
      {
        key: "requirePhoneLast3",
        label:
          lang === "fr"
            ? "3 derniers chiffres téléphone"
            : "آخر 3 أرقام الهاتف",
      },
      {
        key: "requireInstantCode",
        label:
          lang === "fr"
            ? "Code instantané (3 chiffres)"
            : "الكود الفوري (3 أرقام)",
      },
      {
        key: "requirePersonalPin",
        label:
          lang === "fr"
            ? "Code personnel du profil"
            : "الكود الشخصي للملف",
      },
      {
        key: "requireSlider",
        label: lang === "fr" ? "Glisser le triangle" : "سحب المثلث",
      },
    ];

    const durations: InstantCodeDuration[] = [30, 40, 50];
    const radii: { val: GpsRadius; label: string }[] = [
      { val: 500, label: "500 m" },
      { val: 2000, label: "2 km" },
      { val: 10000, label: "10 km" },
    ];

    return (
      <div className="px-5 pb-6 pt-1 space-y-4">
        {/* Auto-lock / Stay open cards */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => persistConfigPartial({ autoLockMinutes: 10 })}
            className={`rounded-2xl border p-3.5 text-start transition-colors space-y-1.5 ${
              cfg.autoLockMinutes > 0
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
            }`}
          >
            <Clock className="w-5 h-5" />
            <p className="text-sm font-bold leading-tight">
              {lang === "fr" ? "Verrouiller après 10 min" : "قفل بعد 10 دقائق"}
            </p>
            <p
              className={`text-[11px] leading-snug ${
                cfg.autoLockMinutes > 0 ? "text-emerald-50" : "text-slate-500"
              }`}
            >
              {lang === "fr"
                ? "Verrouillage auto après 10 minutes"
                : "قفل تلقائي كل 10 دقائق"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => persistConfigPartial({ autoLockMinutes: 0 })}
            className={`rounded-2xl border p-3.5 text-start transition-colors space-y-1.5 ${
              cfg.autoLockMinutes === 0
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
            }`}
          >
            <LockOpen className="w-5 h-5" />
            <p className="text-sm font-bold leading-tight">
              {lang === "fr" ? "Garder ouvert" : "إبقاء مفتوحاً"}
            </p>
            <p
              className={`text-[11px] leading-snug ${
                cfg.autoLockMinutes === 0 ? "text-emerald-50" : "text-slate-500"
              }`}
            >
              {lang === "fr"
                ? "L'application reste ouverte en continu"
                : "يبقى التطبيق مفتوحاً باستمرار"}
            </p>
          </button>
        </div>

        {/* Protection Data Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            {lang === "fr"
              ? "Complétez vos données de protection"
              : "أكمل بيانات الحماية"}
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">
                {lang === "fr" ? "Numéro de téléphone" : "رقم الهاتف"}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={phoneDraft}
                onChange={(e) => {
                  setPhoneDraft(e.target.value);
                  saveContactDrafts(e.target.value, postalDraft);
                }}
                placeholder="07xxxxxxxx"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">
                {lang === "fr" ? "Code postal" : "الرمز البريدي"}
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={postalDraft}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "");
                  setPostalDraft(val);
                  saveContactDrafts(phoneDraft, val);
                }}
                placeholder="78130"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Personal Code box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {lang === "fr"
                  ? "Code personnel (4 chiffres + @ #)"
                  : "الكود الشخصي (4 أرقام + @ #)"}
              </span>
            </div>
            <p className="text-xs font-medium text-emerald-700">
              {hasRegisteredPersonalPin(cfg)
                ? lang === "fr"
                  ? "Code personnel enregistré dans votre profil."
                  : "الكود الشخصي محفوظ في ملفك الشخصي."
                : lang === "fr"
                  ? "Aucun code personnel enregistré pour l'instant."
                  : "لم يُسجّل كود شخصي بعد."}
            </p>
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                window.dispatchEvent(new CustomEvent(OPEN_PROFILE_EVENT));
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-3 transition-colors"
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>
                {lang === "fr"
                  ? "Modifier mon code dans le profil"
                  : "تعديل الكود في الملف الشخصي"}
              </span>
            </button>
          </div>

          {/* Instant Code Duration Selector */}
          <div className="grid grid-cols-3 gap-2">
            {durations.map((dur) => (
              <button
                key={dur}
                type="button"
                onClick={() =>
                  persistConfigPartial({ instantCodeDuration: dur })
                }
                className={`py-2 rounded-xl border text-xs font-bold font-mono tabular-nums transition-colors ${
                  cfg.instantCodeDuration === dur
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {dur}s
              </button>
            ))}
          </div>
        </div>

        {/* Oui / Non Verification Toggles */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {lang === "fr"
                ? "Codes requis pour la garde (Oui / Non)"
                : "التحققات المطلوبة للحارس (نعم / لا)"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === "fr"
                ? "Activez ou désactivez chaque vérification librement :"
                : "فعّل أو أوقف كل وسيلة تحقق بحرية:"}
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {checkRows.map((row) => {
              const isOn = Boolean(cfg[row.key]);
              return (
                <div
                  key={row.key}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    {row.label}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => persistConfigPartial({ [row.key]: true })}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors min-h-[34px] ${
                        isOn
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {lang === "fr" ? "Oui" : "نعم"}
                    </button>
                    <button
                      type="button"
                      onClick={() => persistConfigPartial({ [row.key]: false })}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors min-h-[34px] ${
                        !isOn
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {lang === "fr" ? "Non" : "لا"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* GPS Safe Zone Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {cfg.gpsEnabled && cfg.gpsLat !== null
                  ? lang === "fr"
                    ? "Zone GPS sûre activée"
                    : "المنطقة الآمنة GPS مفعّلة"
                  : lang === "fr"
                    ? "Zone GPS désactivée"
                    : "المنطقة الآمنة GPS معطّلة"}
              </span>
            </div>
            {cfg.gpsEnabled && (
              <button
                type="button"
                onClick={() =>
                  persistConfigPartial({
                    gpsEnabled: false,
                    gpsLat: null,
                    gpsLng: null,
                  })
                }
                className="text-xs font-medium text-red-600 hover:underline"
              >
                {lang === "fr" ? "Désactiver" : "إلغاء"}
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {radii.map((r) => (
              <button
                key={r.val}
                type="button"
                onClick={() => persistConfigPartial({ gpsRadiusMeters: r.val })}
                className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                  cfg.gpsRadiusMeters === r.val
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={gpsLoading}
            onClick={handleSetGpsSafeZone}
            className="w-full rounded-xl bg-[#0B1220] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold py-3 transition-colors"
          >
            {gpsLoading
              ? lang === "fr"
                ? "Localisation en cours..."
                : "جاري تحديد الموقع..."
              : lang === "fr"
                ? "Fixer la zone GPS sûre"
                : "تحديد المنطقة الآمنة GPS"}
          </button>

          {gpsStatusMsg && (
            <p className="text-xs text-emerald-700 text-center font-medium">
              {gpsStatusMsg}
            </p>
          )}
        </div>

        {/* Bottom 2 Emerald Preset Cards: Mode jeunes / Mode seniors */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleActivatePreset("young")}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white p-4 text-start space-y-1.5 transition-colors shadow-sm"
          >
            <ShieldCheck className="w-5 h-5" />
            <p className="text-sm font-bold">
              {lang === "fr" ? "Mode jeunes" : "وضع الشباب"}
            </p>
            <p className="text-[11px] text-emerald-50 leading-snug">
              {lang === "fr"
                ? "Codes + ouverture temporaire 10 min"
                : "الكودات + قفل تلقائي 10 دقائق"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleActivatePreset("seniors")}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white p-4 text-start space-y-1.5 transition-colors shadow-sm"
          >
            <Fingerprint className="w-5 h-5" />
            <p className="text-sm font-bold">
              {lang === "fr" ? "Mode seniors" : "وضع كبار السن"}
            </p>
            <p className="text-[11px] text-emerald-50 leading-snug">
              {lang === "fr"
                ? "Ouvert sans fermeture auto (schéma)"
                : "مفتوح دائماً مع نمط القفل"}
            </p>
          </button>
        </div>
      </div>
    );
  };

  // Screenshot 5: Sleek Dark Navy Verification Card inside White Modal
  const renderVerifyStep = () => {
    const isDisable = pendingAction === "disable_guard";
    const prof = loadAccountProfile();
    const showPhoneBox =
      cfg.requirePhoneLast3 && Boolean(extractPhoneLast3(userPhone || prof.phone));
    const showPostalBox =
      cfg.requirePostalCode &&
      Boolean(extractPostalDigits(prof.postalCode, postalAddress || prof.postalAddress));
    const showPinBox = cfg.requirePersonalPin && hasRegisteredPersonalPin(cfg);
    const prefixSymbol = pinFormatInput === "hash_at" ? "#" : "@";
    const suffixSymbol = pinFormatInput === "hash_at" ? "@" : "#";

    return (
      <div className="px-4 pb-5 pt-1">
        <div className="rounded-3xl bg-[#0B1220] text-white p-4 sm:p-5 space-y-4 shadow-inner">
          {isDisable && (
            <p className="text-xs text-amber-300 text-center font-medium">
              {lang === "fr"
                ? "Confirmez votre identité pour désactiver le garde"
                : "تحقق من هويتك لتعطيل الحارس"}
            </p>
          )}

          {showPatternPanel ? (
            <div className="space-y-3 bg-white rounded-2xl p-4 text-slate-900">
              <PatternLockPad
                mode={patternSettingMode && !isDisable ? "set" : "verify"}
                lang={lang}
                error={unlockError}
                onClearError={() => setUnlockError("")}
                onComplete={async (patternStr) => {
                  if (lockoutSecondsLeft > 0) return;
                  if (patternSettingMode && !isDisable) {
                    await saveGuardPattern(patternStr);
                    setPatternSettingMode(false);
                    setShowPatternPanel(false);
                    completeUnlock({ ...cfg, enabled: true });
                    return;
                  }
                  const ok = await verifyGuardPattern(patternStr);
                  if (ok) {
                    setShowPatternPanel(false);
                    completeUnlock({ ...cfg, enabled: true });
                  } else {
                    registerFailedAttempt(
                      lang === "fr"
                        ? "Schéma incorrect. Réessayez."
                        : "نمط القفل غير صحيح."
                    );
                  }
                }}
              />
              {!patternSettingMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPatternPanel(false);
                    setUnlockError("");
                  }}
                  className="w-full text-xs text-slate-600 hover:text-slate-900 py-1"
                >
                  {lang === "fr" ? "Retour aux codes" : "العودة للكودات"}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Phone Last 3 & Postal Code Row */}
              {(showPhoneBox || showPostalBox) && (
                <div className="grid grid-cols-2 gap-3">
                  {showPhoneBox && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-200 block leading-tight">
                        {lang === "fr"
                          ? "3 derniers chiffres du téléphone"
                          : "آخر 3 أرقام الهاتف"}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={3}
                        value={phoneLast3Input}
                        onChange={(e) => {
                          setPhoneLast3Input(normalizeDigits(e.target.value));
                          setUnlockError("");
                        }}
                        placeholder="• • •"
                        className="w-full h-12 rounded-xl bg-[#111C30] border border-slate-700/80 text-center text-white font-mono text-base tracking-[0.35em] placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  )}
                  {showPostalBox && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-200 block leading-tight">
                        {lang === "fr" ? "Code postal" : "الرمز البريدي"}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={6}
                        value={postalInput}
                        onChange={(e) => {
                          setPostalInput(normalizeDigits(e.target.value));
                          setUnlockError("");
                        }}
                        placeholder="—"
                        className="w-full h-12 rounded-xl bg-[#111C30] border border-slate-700/80 text-center text-white font-mono text-base tracking-widest placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Live Rotating Instant Code Row */}
              {cfg.requireInstantCode && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-200 block">
                      {lang === "fr" ? "Code instantané" : "الكود الفوري"}
                    </span>
                    <div className="h-12 rounded-xl bg-[#111C30] border border-slate-700/80 flex items-center justify-center gap-2.5 px-2">
                      <span
                        dir="ltr"
                        className="text-lg font-bold font-mono tracking-[0.2em] text-emerald-400"
                      >
                        {instantCode}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-mono tabular-nums text-amber-400">
                        <Timer className="w-3.5 h-3.5" />
                        {instantSecondsLeft}s
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-200 block">
                      {lang === "fr" ? "Code instantané" : "أدخل الكود"}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      maxLength={3}
                      value={instantCodeInput}
                      onChange={(e) => {
                        setInstantCodeInput(normalizeDigits(e.target.value));
                        setUnlockError("");
                      }}
                      placeholder="• • •"
                      className="w-full h-12 rounded-xl bg-[#111C30] border border-slate-700/80 text-center text-white font-mono text-base tracking-[0.35em] placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* Personal Code with @ • • • • # / # • • • • @ Wrapper */}
              {showPinBox && (
                <div className="space-y-2.5">
                  <label className="text-[11px] font-semibold text-slate-200 block">
                    {lang === "fr"
                      ? "Code personnel (@/# + 4 chiffres)"
                      : "الكود الشخصي (@/# + 4 أرقام)"}
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      dir="ltr"
                      onClick={() => setPinFormatInput("at_hash")}
                      className={`h-10 rounded-xl border text-xs font-bold font-mono tracking-widest transition-colors ${
                        pinFormatInput === "at_hash"
                          ? "bg-emerald-600 border-emerald-500 text-white"
                          : "bg-[#111C30] border-slate-700 text-slate-300"
                      }`}
                    >
                      @ • • • • #
                    </button>
                    <button
                      type="button"
                      dir="ltr"
                      onClick={() => setPinFormatInput("hash_at")}
                      className={`h-10 rounded-xl border text-xs font-bold font-mono tracking-widest transition-colors ${
                        pinFormatInput === "hash_at"
                          ? "bg-emerald-600 border-emerald-500 text-white"
                          : "bg-[#111C30] border-slate-700 text-slate-300"
                      }`}
                    >
                      # • • • • @
                    </button>
                  </div>

                  <div
                    dir="ltr"
                    className="h-12 rounded-xl bg-[#111C30] border border-slate-700/80 flex items-center overflow-hidden"
                  >
                    <span className="w-11 h-full flex items-center justify-center text-amber-400 font-bold text-base border-e border-slate-700/80 shrink-0">
                      {prefixSymbol}
                    </span>
                    <input
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={6}
                      value={pinDigitsInput}
                      onChange={(e) => {
                        setPinDigitsInput(normalizeDigits(e.target.value));
                        setUnlockError("");
                      }}
                      placeholder="• • • •"
                      className="flex-1 bg-transparent text-center text-white font-mono text-base tracking-[0.35em] placeholder:text-slate-500 focus:outline-none px-2"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? "Hide" : "Show"}
                      className="px-2.5 h-full text-slate-400 hover:text-white transition-colors"
                    >
                      {showPin ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <span className="w-11 h-full flex items-center justify-center text-amber-400 font-bold text-base border-s border-slate-700/80 shrink-0">
                      {suffixSymbol}
                    </span>
                  </div>
                </div>
              )}

              {/* Post-unlock duration buttons */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-slate-200 block">
                  {lang === "fr"
                    ? "Après ouverture du verrou"
                    : "بعد فتح القفل"}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPostUnlockAutoLock(0)}
                    className={`h-11 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors px-2 ${
                      postUnlockAutoLock === 0
                        ? "bg-emerald-600 border-emerald-500 text-white"
                        : "bg-[#111C30] border-slate-700 text-slate-200"
                    }`}
                  >
                    <LockOpen className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {lang === "fr" ? "Garder ouvert" : "إبقاء مفتوحاً"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostUnlockAutoLock(10)}
                    className={`h-11 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors px-2 ${
                      postUnlockAutoLock > 0
                        ? "bg-emerald-600 border-emerald-500 text-white"
                        : "bg-[#111C30] border-slate-700 text-slate-200"
                    }`}
                  >
                    <Clock className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {lang === "fr" ? "Verrouiller 10m" : "قفل بعد 10 د"}
                    </span>
                  </button>
                </div>
              </div>

              {unlockError && (
                <p className="text-xs text-rose-300 text-center font-medium">
                  {unlockError}
                </p>
              )}

              {lockoutSecondsLeft > 0 && (
                <p className="text-xs font-mono tabular-nums text-amber-300 text-center">
                  {lockoutSecondsLeft}s
                </p>
              )}

              {/* Draggable Yellow Triangle Slider OR Confirm Button */}
              {cfg.requireSlider ? (
                <TriangleSlideTrack
                  lang={lang}
                  completed={sliderDone}
                  disabled={lockoutSecondsLeft > 0}
                  onUnlock={() => {
                    setSliderDone(true);
                    void validateAndUnlock();
                  }}
                />
              ) : (
                <button
                  type="button"
                  disabled={lockoutSecondsLeft > 0}
                  onClick={() => void validateAndUnlock()}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-bold transition-colors"
                >
                  {isDisable
                    ? lang === "fr"
                      ? "Confirmer la désactivation"
                      : "تأكيد تعطيل الحارس"
                    : lang === "fr"
                      ? "Déverrouiller"
                      : "فتح التطبيق"}
                </button>
              )}

              {/* Quick Pattern Unlock Button */}
              {hasSavedPattern() && (
                <button
                  type="button"
                  onClick={() => {
                    setPatternSettingMode(false);
                    setShowPatternPanel(true);
                    setUnlockError("");
                  }}
                  className="w-full h-12 rounded-2xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-700/50 text-emerald-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Fingerprint className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === "fr"
                      ? "Déverrouillage rapide (schéma)"
                      : "فتح سريع بالنمط"}
                  </span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Always-available safety recovery link on full lock screen */}
        {showLockScreen && (
          <div className="pt-3 text-center">
            <button
              type="button"
              onClick={handleEmergencyUnlock}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline py-1"
            >
              {lang === "fr"
                ? "Réinitialiser et ouvrir le verrou"
                : "فتح القفل وإعادة الضبط"}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {!showLockScreen && children}

      {/* Full Lock Gate Overlay */}
      {showLockScreen && (
        <div
          dir={lang === "fr" ? "ltr" : "rtl"}
          className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl animate-fade-up">
            {renderModalHeader(false)}
            {userName && (
              <p className="px-5 pb-1 text-xs font-medium text-slate-500">
                <Lock className="w-3.5 h-3.5 inline me-1" />
                {appName} · {userName}
              </p>
            )}
            {renderVerifyStep()}
          </div>
        </div>
      )}

      {/* Guard Setup / Choice / Disable Modal */}
      {modalOpen && !showLockScreen && (
        <div
          dir={lang === "fr" ? "ltr" : "rtl"}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setModalOpen(false);
            setPendingAction(null);
            resetVerifyInputs();
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl animate-fade-up"
          >
            {renderModalHeader(modalStep !== "choice", () => {
              setUnlockError("");
              setShowPatternPanel(false);
              setModalStep(modalStep === "verify" ? "configure" : "choice");
            })}

            {modalStep === "choice" && renderChoiceStep()}
            {modalStep === "configure" && renderConfigureStep()}
            {modalStep === "verify" && renderVerifyStep()}
          </div>
        </div>
      )}
    </>
  );
}
