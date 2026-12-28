import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import type { AppLang } from "../types";
import {
  CONFIRM_DISABLE_GUARD_EVENT,
  GUARD_PIN_UPDATED_EVENT,
  OPEN_SMART_GUARD_SETTINGS_EVENT,
  clearPersonalPinOnConfig,
  detectProtectionChoice,
  extractPostalDigits,
  grantSessionUnlockProof,
  hasRegisteredPersonalPin,
  hasSavedPattern,
  loadGuardConfig,
  normalizeDigits,
  saveGuardConfig,
  setPersonalPinOnConfig,
  verifyGuardPattern,
  verifyPersonalPin,
  type AccountProfile,
  type GuardConfig,
  type PinFormat,
  type ProtectionChoice,
} from "../utils/smartGuardPin";
import { PatternLockPad } from "./PatternLockPad";

interface AccountProfileSectionProps {
  profile: AccountProfile;
  lang: AppLang;
  onSaveProfile: (next: AccountProfile) => void;
  appName?: string;
}

export function AccountProfileSection({
  profile,
  lang,
  onSaveProfile,
  appName = "AMIGO1",
}: AccountProfileSectionProps) {
  const [draft, setDraft] = useState<AccountProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  const [cfg, setCfg] = useState<GuardConfig>(() => loadGuardConfig());

  // @ 1234 # / # 1234 @ Personal Code Editor
  const [currentFormat, setCurrentFormat] = useState<PinFormat>(
    () => loadGuardConfig().pinFormat || "at_hash"
  );
  const [currentDigits, setCurrentDigits] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);

  const [newFormat, setNewFormat] = useState<PinFormat>(
    () => loadGuardConfig().pinFormat || "at_hash"
  );
  const [newDigits, setNewDigits] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Switch guard verification
  const [pendingSwitchChoice, setPendingSwitchChoice] =
    useState<ProtectionChoice | null>(null);
  const [switchPinDigits, setSwitchPinDigits] = useState("");
  const [switchPinFormat, setSwitchPinFormat] = useState<PinFormat>(
    () => loadGuardConfig().pinFormat || "at_hash"
  );
  const [switchVerifyError, setSwitchVerifyError] = useState("");
  const [confirmResetPin, setConfirmResetPin] = useState(false);

  // Collapsible options overview
  const [optionsOpen, setOptionsOpen] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    const sync = () => {
      const latest = loadGuardConfig();
      setCfg(latest);
      setCurrentFormat(latest.pinFormat || "at_hash");
    };
    window.addEventListener(GUARD_PIN_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(GUARD_PIN_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const currentChoice = detectProtectionChoice(cfg);
  const hasExistingPin = hasRegisteredPersonalPin(cfg);

  const handleSaveProfileForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPostal =
      draft.postalCode?.trim() || extractPostalDigits(undefined, draft.postalAddress);
    onSaveProfile({
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      postalCode: cleanedPostal,
      postalAddress: draft.postalAddress.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const savePinAndOptionallyActivate = async (activateOnlyAppCode: boolean) => {
    setPinMsg(null);
    const latest = loadGuardConfig();
    const currentlyHasPin = hasRegisteredPersonalPin(latest);

    if (currentlyHasPin) {
      const ok = await verifyPersonalPin(latest, currentDigits, currentFormat);
      if (!ok) {
        setPinMsg({
          type: "err",
          text:
            lang === "fr"
              ? "Le code actuel est incorrect. Utilisez « Réinitialiser » si vous l'avez oublié."
              : "الكود الحالي غير صحيح. يمكنك الضغط على «إعادة تعيين الكود» إن نسيته.",
        });
        return;
      }
    }

    const cleanNew = normalizeDigits(newDigits);
    if (cleanNew.length < 4 || cleanNew.length > 6) {
      setPinMsg({
        type: "err",
        text:
          lang === "fr"
            ? "Entrez un code de 4 à 6 chiffres."
            : "أدخل كوداً مكوناً من 4 إلى 6 أرقام.",
      });
      return;
    }

    let updated = await setPersonalPinOnConfig(latest, cleanNew, newFormat);
    if (activateOnlyAppCode) {
      updated = {
        ...updated,
        enabled: true,
        mode: "young",
        autoLockMinutes: 10,
        requirePersonalPin: true,
        requirePostalCode: false,
        requirePhoneLast3: false,
        requireInstantCode: false,
        requireSlider: false,
        failedAttempts: 0,
        lockoutUntil: 0,
        recoveryRequired: false,
      };
    }

    saveGuardConfig(updated, appName);
    if (activateOnlyAppCode) {
      grantSessionUnlockProof(updated.autoLockMinutes);
    }
    setCfg(updated);
    setCurrentDigits("");
    setNewDigits("");
    setConfirmResetPin(false);
    setCurrentFormat(newFormat);
    setSwitchPinFormat(newFormat);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
    setPinMsg({
      type: "ok",
      text: activateOnlyAppCode
        ? lang === "fr"
          ? "Code enregistré et mode Code App activé."
          : "تم حفظ الكود وتفعيل وضع كود التطبيق بنجاح."
        : lang === "fr"
          ? "Code personnel mis à jour avec succès."
          : "تم تحديث الكود الشخصي بنجاح.",
    });
  };

  const handleUpdatePersonalPin = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePinAndOptionallyActivate(false);
  };

  const handleResetForgottenPin = () => {
    const latest = loadGuardConfig();
    const cleared = clearPersonalPinOnConfig(latest);
    saveGuardConfig(cleared, appName);
    setCfg(cleared);
    setCurrentDigits("");
    setConfirmResetPin(false);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
    setPinMsg({
      type: "ok",
      text:
        lang === "fr"
          ? "Ancien code effacé. Saisissez maintenant votre nouveau code (4 chiffres)."
          : "تم مسح الكود القديم. أدخل الآن كودك الجديد (4 أرقام).",
    });
  };

  const applyProtectionChoice = (choice: ProtectionChoice) => {
    let next: GuardConfig;
    if (choice === "guard_biometric") {
      next = {
        ...cfg,
        enabled: true,
        mode: "seniors",
        autoLockMinutes: 0,
        requirePersonalPin: false,
        requirePostalCode: false,
        requirePhoneLast3: false,
        requireInstantCode: false,
        requireSlider: true,
      };
    } else if (choice === "app_code_only") {
      next = {
        ...cfg,
        enabled: true,
        mode: "young",
        autoLockMinutes: 10,
        requirePersonalPin: true,
        requirePostalCode: false,
        requirePhoneLast3: false,
        requireInstantCode: false,
        requireSlider: false,
      };
    } else {
      next = {
        ...cfg,
        enabled: true,
        mode: "young",
        autoLockMinutes: 10,
        requirePersonalPin: hasRegisteredPersonalPin(cfg),
        requirePostalCode: true,
        requirePhoneLast3: true,
        requireInstantCode: true,
        requireSlider: true,
      };
    }

    const needsSetup =
      (choice === "guard_biometric" && !hasSavedPattern()) ||
      (choice === "app_code_only" && !hasRegisteredPersonalPin(next));

    if (needsSetup) {
      if (choice === "app_code_only") {
        setPinMsg({
          type: "err",
          text:
            lang === "fr"
              ? "Créez d'abord votre code personnel (4 chiffres) ci-dessus."
              : "أنشئ أولاً الكود الشخصي (4 أرقام) بالأعلى.",
        });
        return;
      }
      window.dispatchEvent(new CustomEvent(OPEN_SMART_GUARD_SETTINGS_EVENT));
      return;
    }

    saveGuardConfig(next, appName);
    setCfg(next);
    grantSessionUnlockProof(next.autoLockMinutes);
    window.dispatchEvent(new CustomEvent(GUARD_PIN_UPDATED_EVENT));
  };

  const handleSelectMode = (choice: ProtectionChoice) => {
    const current = loadGuardConfig();
    const activeChoice = detectProtectionChoice(current);

    if (current.enabled && activeChoice && activeChoice !== choice) {
      const needsPattern = current.mode === "seniors" && hasSavedPattern();
      const needsPin =
        current.mode !== "seniors" && hasRegisteredPersonalPin(current);
      if (needsPattern || needsPin) {
        setSwitchPinDigits("");
        setSwitchPinFormat(current.pinFormat || "at_hash");
        setSwitchVerifyError("");
        setPendingSwitchChoice(choice);
        return;
      }
    }

    setPendingSwitchChoice(null);
    applyProtectionChoice(choice);
  };

  const modes: {
    id: ProtectionChoice;
    title: string;
    subtitle: string;
    icon: typeof ShieldCheck;
  }[] = [
    {
      id: "guard_code",
      title: lang === "fr" ? "Mode Junior" : "وضع الشباب (Junior)",
      subtitle:
        lang === "fr"
          ? "Tous codes + curseur + verrou 10 min"
          : "جميع الكودات + السحب + قفل 10 د",
      icon: ShieldCheck,
    },
    {
      id: "guard_biometric",
      title: lang === "fr" ? "Mode Senior" : "وضع كبار السن (Senior)",
      subtitle:
        lang === "fr"
          ? "Ouvert continu + schéma + curseur"
          : "مفتوح دائماً + نمط القفل + السحب",
      icon: Fingerprint,
    },
    {
      id: "app_code_only",
      title: lang === "fr" ? "Code App" : "كود التطبيق",
      subtitle:
        lang === "fr"
          ? "Code personnel (4 chiffres) uniquement"
          : "الكود الشخصي (4 أرقام) فقط",
      icon: KeyRound,
    },
  ];

  const curPrefix = currentFormat === "hash_at" ? "#" : "@";
  const curSuffix = currentFormat === "hash_at" ? "@" : "#";
  const newPrefix = newFormat === "hash_at" ? "#" : "@";
  const newSuffix = newFormat === "hash_at" ? "@" : "#";

  return (
    <div className="space-y-5">
      {/* Personal Code (@ 1234 # / # 1234 @) Manager — Screenshot 6 */}
      <form
        onSubmit={handleUpdatePersonalPin}
        className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">
              {lang === "fr"
                ? "Code de l'application (4 chiffres)"
                : "كود التطبيق (4 أرقام)"}
            </h3>
          </div>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
              currentChoice === "app_code_only"
                ? "bg-emerald-600 text-white"
                : hasExistingPin
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-200 text-slate-600"
            }`}
          >
            {currentChoice === "app_code_only"
              ? lang === "fr"
                ? "Activé"
                : "مفعّل"
              : hasExistingPin
                ? lang === "fr"
                  ? "Enregistré"
                  : "محفوظ"
                : lang === "fr"
                  ? "Non défini"
                  : "غير مضبوط"}
          </span>
        </div>

        {hasExistingPin && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-amber-900">
                {lang === "fr"
                  ? "Entrez le code actuel pour le modifier"
                  : "أدخل الكود الحالي لتعديله"}
              </p>
              {!confirmResetPin ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetPin(true)}
                  className="text-[11px] font-semibold text-amber-800 hover:text-red-700 underline whitespace-nowrap"
                >
                  {lang === "fr" ? "Code oublié ?" : "نسيت الكود؟"}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetForgottenPin}
                    className="text-[11px] font-bold text-white bg-red-600 hover:bg-red-700 px-2 py-0.5 rounded-md whitespace-nowrap"
                  >
                    {lang === "fr" ? "Réinitialiser" : "تأكيد المسح"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetPin(false)}
                    className="text-[11px] font-medium text-slate-600 px-1"
                  >
                    {lang === "fr" ? "Annuler" : "إلغاء"}
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                dir="ltr"
                onClick={() => setCurrentFormat("at_hash")}
                className={`h-9 rounded-xl border text-xs font-bold font-mono transition-colors ${
                  currentFormat === "at_hash"
                    ? "bg-amber-600 border-amber-600 text-white"
                    : "bg-white border-amber-200 text-slate-700"
                }`}
              >
                @ 1234 #
              </button>
              <button
                type="button"
                dir="ltr"
                onClick={() => setCurrentFormat("hash_at")}
                className={`h-9 rounded-xl border text-xs font-bold font-mono transition-colors ${
                  currentFormat === "hash_at"
                    ? "bg-amber-600 border-amber-600 text-white"
                    : "bg-white border-amber-200 text-slate-700"
                }`}
              >
                # 1234 @
              </button>
            </div>
            <div
              dir="ltr"
              className="h-11 rounded-xl bg-white border border-amber-300 flex items-center overflow-hidden"
            >
              <span className="w-10 h-full flex items-center justify-center text-amber-600 font-bold border-e border-amber-200">
                {curPrefix}
              </span>
              <input
                type={showCurrent ? "text" : "password"}
                inputMode="numeric"
                maxLength={6}
                value={currentDigits}
                onChange={(e) => {
                  setCurrentDigits(normalizeDigits(e.target.value));
                  setPinMsg(null);
                }}
                placeholder="• • • •"
                className="flex-1 bg-transparent text-center text-slate-900 font-mono text-sm tracking-[0.3em] focus:outline-none px-2"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="px-2.5 text-slate-500 hover:text-slate-800"
              >
                {showCurrent ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
              <span className="w-10 h-full flex items-center justify-center text-amber-600 font-bold border-s border-amber-200">
                {curSuffix}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              dir="ltr"
              onClick={() => setNewFormat("at_hash")}
              className={`h-9 rounded-xl border text-xs font-bold font-mono transition-colors ${
                newFormat === "at_hash"
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              @ 1234 #
            </button>
            <button
              type="button"
              dir="ltr"
              onClick={() => setNewFormat("hash_at")}
              className={`h-9 rounded-xl border text-xs font-bold font-mono transition-colors ${
                newFormat === "hash_at"
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              # 1234 @
            </button>
          </div>

          <div
            dir="ltr"
            className="h-11 rounded-xl bg-white border border-slate-300 flex items-center overflow-hidden"
          >
            <span className="w-10 h-full flex items-center justify-center text-emerald-700 font-bold border-e border-slate-200 shrink-0">
              {newPrefix}
            </span>
            <input
              type={showNew ? "text" : "password"}
              inputMode="numeric"
              maxLength={6}
              value={newDigits}
              onChange={(e) => {
                setNewDigits(normalizeDigits(e.target.value));
                setPinMsg(null);
              }}
              placeholder="1234"
              className="flex-1 min-w-0 bg-transparent text-center text-slate-900 font-mono text-sm tracking-[0.25em] focus:outline-none px-2"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="px-2.5 text-slate-500 hover:text-slate-800 shrink-0"
            >
              {showNew ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
            <span className="w-10 h-full flex items-center justify-center text-emerald-700 font-bold border-s border-slate-200 shrink-0">
              {newSuffix}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="submit"
              className="h-10 px-3 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-600 text-emerald-700 text-xs font-bold whitespace-nowrap transition-colors"
            >
              {lang === "fr"
                ? hasExistingPin
                  ? "Mettre à jour"
                  : "Enregistrer seulement"
                : hasExistingPin
                  ? "تحديث الكود فقط"
                  : "حفظ الكود فقط"}
            </button>

            <button
              type="button"
              onClick={() => void savePinAndOptionallyActivate(true)}
              className="h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap transition-colors"
            >
              {lang === "fr"
                ? "Enregistrer & activer"
                : "حفظ وتفعيل كود التطبيق"}
            </button>
          </div>
        </div>

        {pinMsg && (
          <p
            className={`text-xs font-medium ${
              pinMsg.type === "ok" ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {pinMsg.text}
          </p>
        )}
      </form>

      {/* 3 Protection Modes — Screenshot 6 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            {lang === "fr"
              ? "Choisir le mode de protection (3 modes)"
              : "اختيار وضع الحماية (3 أوضاع)"}
          </h3>
          {cfg.enabled && (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent(CONFIRM_DISABLE_GUARD_EVENT))
              }
              className="text-xs font-semibold text-red-600 hover:text-red-700"
            >
              {lang === "fr" ? "Désactiver" : "تعطيل الحارس"}
            </button>
          )}
        </div>

        <div className="space-y-2">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = currentChoice === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMode(m.id)}
                className={`w-full flex items-center gap-3.5 rounded-2xl border p-3.5 text-start transition-colors ${
                  active
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                    : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    active ? "text-emerald-600" : "text-slate-500"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold">{m.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{m.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Verification before switching active guard */}
        {pendingSwitchChoice && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-amber-300 space-y-3 animate-fade-up">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                {lang === "fr"
                  ? "Vérifiez votre protection actuelle pour changer"
                  : "تحقق من الحماية الحالية قبل التبديل"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPendingSwitchChoice(null);
                  setSwitchVerifyError("");
                }}
                className="text-slate-500 hover:text-slate-800 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {cfg.mode === "seniors" ? (
              <PatternLockPad
                mode="verify"
                lang={lang}
                error={switchVerifyError}
                onClearError={() => setSwitchVerifyError("")}
                onComplete={async (patternStr) => {
                  const ok = await verifyGuardPattern(patternStr);
                  if (ok) {
                    const target = pendingSwitchChoice;
                    setPendingSwitchChoice(null);
                    setSwitchVerifyError("");
                    applyProtectionChoice(target);
                  } else {
                    setSwitchVerifyError(
                      lang === "fr" ? "Schéma incorrect." : "نمط القفل غير صحيح."
                    );
                  }
                }}
              />
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const latest = loadGuardConfig();
                  const ok = await verifyPersonalPin(
                    latest,
                    switchPinDigits,
                    switchPinFormat
                  );
                  if (ok) {
                    const target = pendingSwitchChoice;
                    setPendingSwitchChoice(null);
                    setSwitchPinDigits("");
                    setSwitchVerifyError("");
                    applyProtectionChoice(target);
                  } else {
                    setSwitchVerifyError(
                      lang === "fr" ? "Code PIN incorrect." : "الكود غير صحيح."
                    );
                  }
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => setSwitchPinFormat("at_hash")}
                    className={`h-8 rounded-lg border text-[11px] font-bold font-mono transition-colors ${
                      switchPinFormat === "at_hash"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    @ 1234 #
                  </button>
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => setSwitchPinFormat("hash_at")}
                    className={`h-8 rounded-lg border text-[11px] font-bold font-mono transition-colors ${
                      switchPinFormat === "hash_at"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    # 1234 @
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={switchPinDigits}
                    onChange={(e) => {
                      setSwitchPinDigits(normalizeDigits(e.target.value));
                      setSwitchVerifyError("");
                    }}
                    placeholder={lang === "fr" ? "Code actuel" : "الكود الحالي"}
                    className="flex-1 bg-white text-slate-900 font-mono text-sm text-center rounded-xl border border-slate-300 px-3 py-2 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl min-h-[38px]"
                  >
                    {lang === "fr" ? "Valider" : "تأكيد"}
                  </button>
                </div>
              </form>
            )}
            {switchVerifyError && cfg.mode !== "seniors" && (
              <p className="text-xs text-red-600">{switchVerifyError}</p>
            )}
          </div>
        )}

        {/* Collapsible Protection Options Overview */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setOptionsOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-start hover:bg-slate-50 transition-colors"
          >
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-bold text-slate-900 truncate">
                {lang === "fr"
                  ? "Options de protection (PIN · Schéma · GPS)"
                  : "خيارات الحماية (الكود · النمط · GPS)"}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <span className="px-2 py-0.5 rounded-md bg-slate-100">
                  PIN {hasExistingPin ? "✓" : "—"}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100">
                  {lang === "fr" ? "Schéma" : "نمط"} {hasSavedPattern() ? "✓" : "—"}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100">
                  GPS {cfg.gpsEnabled ? "✓" : "—"}
                </span>
              </div>
            </div>
            {optionsOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            )}
          </button>
          {optionsOpen && (
            <div className="px-4 pb-3.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600">
                {lang === "fr"
                  ? "Ouvrir la configuration détaillée du garde"
                  : "فتح الإعدادات الكاملة للحارس الذكي"}
              </span>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent(OPEN_SMART_GUARD_SETTINGS_EVENT)
                  )
                }
                className="text-xs font-bold text-emerald-700 hover:underline whitespace-nowrap"
              >
                {lang === "fr" ? "Configurer" : "ضبط"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Personal Info Form */}
      <form
        onSubmit={handleSaveProfileForm}
        className="pt-4 border-t border-slate-200 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <User className="w-4 h-4 text-blue-700" />
          <span>{lang === "fr" ? "Informations personnelles" : "البيانات الشخصية"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={draft.fullName}
            onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
            placeholder={lang === "fr" ? "Nom complet" : "الاسم الكامل"}
            className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600"
          />
          <input
            type="tel"
            dir="ltr"
            value={draft.phone}
            onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
            placeholder={lang === "fr" ? "Téléphone" : "رقم الهاتف"}
            className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600"
          />
          <input
            type="email"
            dir="ltr"
            value={draft.email}
            readOnly={Boolean(profile.email)}
            onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))}
            placeholder={lang === "fr" ? "E-mail" : "البريد الإلكتروني"}
            className="w-full bg-slate-100 text-slate-700 placeholder:text-slate-400 text-sm rounded-xl border border-slate-200 px-3.5 py-2.5 focus:outline-none"
          />
          <input
            type="text"
            dir="ltr"
            inputMode="numeric"
            maxLength={16}
            value={draft.postalCode ?? ""}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                postalCode: normalizeDigits(e.target.value),
              }))
            }
            placeholder={lang === "fr" ? "Code postal" : "الرمز البريدي"}
            className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs font-medium text-blue-700">
            {savedNotice
              ? lang === "fr"
                ? "Profil enregistré"
                : "تم حفظ البيانات"
              : ""}
          </span>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-bold bg-blue-700 hover:bg-blue-800 text-white rounded-xl transition-colors min-h-[38px]"
          >
            {lang === "fr" ? "Enregistrer" : "حفظ المعلومات"}
          </button>
        </div>
      </form>
    </div>
  );
}

interface AccountProfileModalProps {
  isOpen: boolean;
  profile: AccountProfile;
  lang: AppLang;
  onClose: () => void;
  onSaveProfile: (next: AccountProfile) => void;
  appName?: string;
}

export function AccountProfileModal({
  isOpen,
  profile,
  lang,
  onClose,
  onSaveProfile,
  appName = "AMIGO1",
}: AccountProfileModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl animate-fade-up"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-blue-700 text-white sticky top-0 z-10">
          <h2 className="text-base font-bold">
            {lang === "fr"
              ? "Connexion rapide & Profil"
              : "الملف الشخصي والحماية السريعة"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "fr" ? "Fermer" : "إغلاق"}
            className="w-9 h-9 rounded-full text-blue-100 hover:text-white hover:bg-white/15 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <AccountProfileSection
            profile={profile}
            lang={lang}
            onSaveProfile={onSaveProfile}
            appName={appName}
          />
        </div>
      </div>
    </div>
  );
}
