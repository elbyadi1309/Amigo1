import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import {
  PROFILE_CONSTRAINTS,
  auth,
  isProfileComplete,
  loadUserProfileFromFirestore,
  saveUserProfileToFirestore,
  signInWithGoogle,
  signOutUser,
  validateProfileInput,
} from "../firebase";
import type { AppLang } from "../types";
import type { AccountProfile } from "../utils/smartGuardPin";

interface AuthOnboardingGateProps {
  lang: AppLang;
  onToggleLang: () => void;
  onProfileReady: (
    profile: AccountProfile,
    user: User,
    existsInCloud: boolean
  ) => void;
  onSignedOut: () => void;
  children: ReactNode;
}

type GateStage = "loading" | "sign_in" | "profile_form" | "ready";

function GoogleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthOnboardingGate({
  lang,
  onToggleLang,
  onProfileReady,
  onSignedOut,
  children,
}: AuthOnboardingGateProps) {
  const isFr = lang === "fr";
  const [stage, setStage] = useState<GateStage>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [hasExistingDoc, setHasExistingDoc] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [postalAddress, setPostalAddress] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setErrorMsg("");

      if (!nextUser) {
        setUser(null);
        setHasExistingDoc(false);
        setStage("sign_in");
        onSignedOut();
        return;
      }

      if (!nextUser.emailVerified) {
        setUser(nextUser);
        setHasExistingDoc(false);
        setErrorMsg(
          isFr
            ? "Votre compte Google doit avoir une adresse e-mail vérifiée."
            : "يجب أن يكون البريد الإلكتروني لحساب جوجل موثّقاً."
        );
        setStage("sign_in");
        return;
      }

      setUser(nextUser);
      setStage("loading");

      try {
        const cloudProfile = await loadUserProfileFromFirestore(nextUser.uid);
        if (!active) return;

        if (cloudProfile && isProfileComplete(cloudProfile)) {
          setHasExistingDoc(true);
          onProfileReady(cloudProfile, nextUser, true);
          setStage("ready");
          return;
        }

        setHasExistingDoc(Boolean(cloudProfile));
        setFullName(cloudProfile?.fullName || nextUser.displayName || "");
        setPhone(cloudProfile?.phone || "");
        setPostalCode(cloudProfile?.postalCode || "");
        setPostalAddress(cloudProfile?.postalAddress || "");
        setStage("profile_form");
      } catch {
        if (!active) return;
        setErrorMsg(
          isFr
            ? "Impossible de charger vos informations. Vérifiez votre connexion et réessayez."
            : "تعذر تحميل بيانات حسابك. تحقق من الاتصال وأعد المحاولة."
        );
        setStage("sign_in");
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isFr, onProfileReady, onSignedOut]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg("");
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === "object" && err && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user") {
        setErrorMsg(
          isFr
            ? "Fenêtre de connexion fermée avant la fin."
            : "تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية."
        );
      } else if (code === "auth/popup-blocked") {
        setErrorMsg(
          isFr
            ? "Le navigateur a bloqué la fenêtre Google. Autorisez les pop-ups puis réessayez."
            : "قام المتصفح بحظر نافذة جوجل. اسمح بالنوافذ المنبثقة ثم أعد المحاولة."
        );
      } else {
        setErrorMsg(
          isFr
            ? "Échec de la connexion avec Google. Réessayez."
            : "فشل تسجيل الدخول بحساب جوجل. أعد المحاولة."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg("");

    const errors = validateProfileInput({
      fullName,
      phone,
      postalCode,
      postalAddress,
    });

    if (errors.fullName) {
      setErrorMsg(
        isFr
          ? "Veuillez saisir votre nom complet (2 à 100 caractères)."
          : "يرجى إدخال الاسم الكامل (من حرفين إلى 100 حرف)."
      );
      return;
    }
    if (errors.phone) {
      setErrorMsg(
        isFr
          ? "Veuillez saisir un numéro de téléphone valide (chiffres uniquement)."
          : "يرجى إدخال رقم هاتف صحيح (أرقام فقط مع إمكانية +)."
      );
      return;
    }
    if (errors.postalCode) {
      setErrorMsg(
        isFr
          ? "Veuillez saisir un code postal valide (3 à 16 caractères)."
          : "يرجى إدخال رمز بريدي صحيح (من 3 إلى 16 خانة)."
      );
      return;
    }
    if (errors.postalAddress) {
      setErrorMsg(
        isFr
          ? "L'adresse postale ne doit pas dépasser 240 caractères."
          : "يجب ألا يتجاوز العنوان البريدي 240 حرفاً."
      );
      return;
    }

    setBusy(true);
    try {
      const saved = await saveUserProfileToFirestore(
        user,
        {
          fullName,
          phone,
          postalCode,
          postalAddress,
        },
        hasExistingDoc
      );
      setHasExistingDoc(true);
      onProfileReady(saved, user, true);
      setStage("ready");
    } catch {
      setErrorMsg(
        isFr
          ? "Impossible d'enregistrer vos informations. Réessayez."
          : "تعذر حفظ معلوماتك الشخصية. تحقق من الحقول وحاول مجدداً."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setErrorMsg("");
    try {
      await signOutUser();
    } finally {
      setBusy(false);
    }
  };

  if (stage === "ready") {
    return <>{children}</>;
  }

  return (
    <div
      dir={isFr ? "ltr" : "rtl"}
      className="min-h-dvh w-full bg-slate-100 text-slate-900 flex flex-col"
    >
      {/* Top Blue Bar */}
      <header className="h-14 px-4 bg-blue-700 text-white shadow-sm flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-100 shrink-0" />
          <span className="text-base font-bold tracking-tight">AMIGO1</span>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-50 hover:text-white hover:bg-white/15 rounded-lg transition-colors min-h-[38px]"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{isFr ? "العربية" : "Français"}</span>
        </button>
      </header>

      {/* Main Centered Onboarding Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          {stage === "loading" && (
            <div className="p-10 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-blue-700 animate-spin" />
              <p className="text-sm font-medium text-slate-600">
                {isFr
                  ? "Vérification du compte et du profil..."
                  : "جارٍ التحقق من حساب جوجل والمعلومات الشخصية..."}
              </p>
            </div>
          )}

          {stage === "sign_in" && (
            <div className="p-6 space-y-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                  <Lock className="w-7 h-7 text-blue-700" />
                </div>
                <h1 className="text-xl font-bold text-slate-900">
                  {isFr ? "Connexion requise" : "تسجيل الدخول مطلوب"}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isFr
                    ? "L'application AMIGO1 s'ouvre uniquement après la connexion avec votre compte Google et l'enregistrement de vos informations personnelles."
                    : "لا يفتح تطبيق AMIGO1 إلا بعد تسجيل الدخول بحساب جوجل وكتابة معلوماتك الشخصية وحفظها."}
                </p>
              </div>

              {/* 2-step indicator */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                  <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>{isFr ? "Compte Google" : "حساب جوجل"}</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 font-medium">
                  <span className="w-5 h-5 rounded-full bg-slate-300 text-white flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>{isFr ? "Profil requis" : "المعلومات الشخصية"}</span>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-300 shadow-sm text-sm font-semibold text-slate-800 transition-colors min-h-[48px] disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-5 h-5 text-blue-700 animate-spin" />
                ) : (
                  <GoogleGlyph />
                )}
                <span>
                  {isFr
                    ? "Se connecter avec Google"
                    : "تسجيل الدخول بحساب جوجل"}
                </span>
              </button>
            </div>
          )}

          {stage === "profile_form" && (
            <form onSubmit={handleSubmitProfile} className="p-6 space-y-5">
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                </div>
                <h1 className="text-lg font-bold text-slate-900">
                  {isFr
                    ? "Complétez vos informations"
                    : "أكمل معلوماتك الشخصية"}
                </h1>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isFr
                    ? "Ces données sont nécessaires pour ouvrir l'application et protéger votre compte."
                    : "هذه البيانات ضرورية لفتح التطبيق وتفعيل الحماية الشخصية لحسابك."}
                </p>
              </div>

              {/* 2-step indicator */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{isFr ? "Google validé" : "تم توثيق جوجل"}</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                  <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>{isFr ? "Profil requis" : "المعلومات الشخصية"}</span>
                </div>
              </div>

              {/* Verified Google Email (read-only) */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 shrink-0">
                  {isFr ? "Compte :" : "الحساب:"}
                </span>
                <span
                  dir="ltr"
                  className="font-mono font-medium text-slate-800 truncate"
                >
                  {user?.email}
                </span>
              </div>

              <div className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <UserIcon className="w-3.5 h-3.5 text-blue-700" />
                    <span>{isFr ? "Nom complet *" : "الاسم الكامل *"}</span>
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={PROFILE_CONSTRAINTS.fullNameMax}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={
                      isFr ? "Ex : Ahmed Benali" : "مثال: محمد أحمد"
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none text-sm text-slate-900 min-h-[44px]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-blue-700" />
                    <span>{isFr ? "Numéro de téléphone *" : "رقم الهاتف *"}</span>
                  </span>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    maxLength={PROFILE_CONSTRAINTS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0612345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none text-sm font-mono text-slate-900 min-h-[44px]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-blue-700" />
                    <span>{isFr ? "Code postal *" : "الرمز البريدي *"}</span>
                  </span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    maxLength={PROFILE_CONSTRAINTS.postalCodeMax}
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="78130"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none text-sm font-mono text-slate-900 min-h-[44px]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 block">
                    {isFr
                      ? "Adresse postale (optionnel)"
                      : "العنوان البريدي (اختياري)"}
                  </span>
                  <input
                    type="text"
                    maxLength={PROFILE_CONSTRAINTS.postalAddressMax}
                    value={postalAddress}
                    onChange={(e) => setPostalAddress(e.target.value)}
                    placeholder={
                      isFr ? "Rue, ville..." : "الشارع، المدينة..."
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:border-blue-600 focus:outline-none text-sm text-slate-900 min-h-[44px]"
                  />
                </label>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors min-h-[48px] disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isFr
                      ? "Enregistrer et ouvrir l'application"
                      : "حفظ المعلومات وفتح التطبيق"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSwitchAccount}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors min-h-[40px]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isFr ? "Changer de compte" : "تغيير حساب جوجل"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      {/* Bottom Blue Bar */}
      <footer className="h-10 bg-blue-700 text-blue-100 text-xs flex items-center justify-center shrink-0">
        <span>AMIGO1</span>
      </footer>
    </div>
  );
}
