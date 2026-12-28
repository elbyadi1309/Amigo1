export const STORAGE_CONFIG_KEY = "amigo_sg_config_v1";
export const STORAGE_UNLOCKED_KEY = "amigo_sg_session_unlocked";
export const STORAGE_SESSION_NONCE_KEY = "amigo_sg_session_nonce";
export const STORAGE_LOCK_DEADLINE_KEY = "amigo_sg_lock_deadline";
export const STORAGE_APP_SEAL_KEY = "amigo_app_guard_seal_v1";
export const STORAGE_MANUAL_LOCK_KEY = "amigo_sg_manual_lock";
export const STORAGE_PATTERN_KEY = "amigo_sg_pattern_v1";
export const STORAGE_PROFILE_KEY = "amigo_account_profile_v1";
export const STORAGE_RECOVERY_FLAG_KEY = "amigo_sg_recovery_v2";

export const GUARD_PIN_UPDATED_EVENT = "amigo_sg_pin_updated";
export const OPEN_PROFILE_EVENT = "amigo_open_profile";
export const OPEN_SMART_GUARD_SETTINGS_EVENT = "amigo_open_smart_guard_settings";
export const LOCK_SMART_GUARD_NOW_EVENT = "amigo_lock_smart_guard_now";
export const CONFIRM_DISABLE_GUARD_EVENT = "amigo_confirm_disable_guard";

export type GuardMode = "young" | "seniors";
export type PinFormat = "at_hash" | "hash_at";
export type InstantCodeDuration = 30 | 40 | 50;
export type GpsRadius = 500 | 2000 | 10000;

export type ProtectionChoice =
  | "guard_code"
  | "guard_biometric"
  | "app_code_only"
  | "guard_manual";

export interface GuardConfig {
  enabled: boolean;
  mode: GuardMode;
  requirePersonalPin: boolean;
  requirePostalCode: boolean;
  requirePhoneLast3: boolean;
  requireInstantCode: boolean;
  requireSlider: boolean;
  pinHash: string;
  pinSalt: string;
  pinFormat: PinFormat;
  instantCodeDuration: InstantCodeDuration;
  autoLockMinutes: number; // 0 = stay open, 10 = auto-lock after 10 min
  gpsEnabled: boolean;
  gpsLat: number | null;
  gpsLng: number | null;
  gpsRadiusMeters: GpsRadius;
  failedAttempts: number;
  lockoutUntil: number;
  recoveryRequired: boolean;
  appName?: string;
}

export interface AccountProfile {
  fullName: string;
  phone: string;
  email: string;
  postalCode?: string;
  postalAddress: string;
}

interface StoredPatternRecord {
  hash: string;
  salt: string;
}

export const DEFAULT_GUARD_CONFIG: GuardConfig = {
  enabled: false,
  mode: "young",
  requirePersonalPin: true,
  requirePostalCode: true,
  requirePhoneLast3: true,
  requireInstantCode: true,
  requireSlider: true,
  pinHash: "",
  pinSalt: "",
  pinFormat: "at_hash",
  instantCodeDuration: 30,
  autoLockMinutes: 10,
  gpsEnabled: false,
  gpsLat: null,
  gpsLng: null,
  gpsRadiusMeters: 2000,
  failedAttempts: 0,
  lockoutUntil: 0,
  recoveryRequired: false,
};

export const DEFAULT_ACCOUNT_PROFILE: AccountProfile = {
  fullName: "",
  phone: "",
  email: "",
  postalCode: "",
  postalAddress: "",
};

function createSalt(): string {
  try {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  const input = `${salt}:${secret}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function generateInstantCode(): string {
  try {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100 + (arr[0] % 900));
  } catch {
    return String(100 + Math.floor(Math.random() * 900));
  }
}

export function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/\D/g, "");
}

export function formatPinWithWrapper(digits: string, format: PinFormat): string {
  const clean = normalizeDigits(digits);
  return format === "hash_at" ? `#${clean}@` : `@${clean}#`;
}

export function extractPostalDigits(postalCode?: string, postalAddress?: string): string {
  const source = (postalCode || postalAddress || "").trim();
  const match = source.match(/\b\d{4,6}\b/);
  return match ? match[0] : source.replace(/\D/g, "").slice(0, 6);
}

export function extractPhoneLast3(phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  return digits.length >= 3 ? digits.slice(-3) : "";
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function loadAccountProfile(): AccountProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_ACCOUNT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<AccountProfile>;
    return {
      fullName: typeof parsed.fullName === "string" ? parsed.fullName : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      email: typeof parsed.email === "string" ? parsed.email : "",
      postalCode: typeof parsed.postalCode === "string" ? parsed.postalCode : "",
      postalAddress:
        typeof parsed.postalAddress === "string" ? parsed.postalAddress : "",
    };
  } catch {
    return { ...DEFAULT_ACCOUNT_PROFILE };
  }
}

export function saveAccountProfile(profile: AccountProfile): void {
  try {
    localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function runOneTimeGuardUnlock(): void {
  try {
    if (localStorage.getItem(STORAGE_RECOVERY_FLAG_KEY) === "1") return;
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuardConfig>;
      const unlockedCfg: GuardConfig = {
        ...DEFAULT_GUARD_CONFIG,
        ...parsed,
        enabled: false,
        failedAttempts: 0,
        lockoutUntil: 0,
        recoveryRequired: false,
      };
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(unlockedCfg));
    }
    localStorage.removeItem(STORAGE_MANUAL_LOCK_KEY);
    sessionStorage.removeItem(STORAGE_UNLOCKED_KEY);
    sessionStorage.removeItem(STORAGE_SESSION_NONCE_KEY);
    sessionStorage.removeItem(STORAGE_LOCK_DEADLINE_KEY);
    localStorage.setItem(STORAGE_RECOVERY_FLAG_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export function emergencyResetGuard(appName = "AMIGO1"): GuardConfig {
  const next: GuardConfig = {
    ...DEFAULT_GUARD_CONFIG,
    enabled: false,
    failedAttempts: 0,
    lockoutUntil: 0,
    recoveryRequired: false,
    appName,
  };
  try {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(next));
    localStorage.setItem(STORAGE_APP_SEAL_KEY, appName);
    localStorage.removeItem(STORAGE_MANUAL_LOCK_KEY);
    localStorage.removeItem(STORAGE_PATTERN_KEY);
    sessionStorage.removeItem(STORAGE_UNLOCKED_KEY);
    sessionStorage.removeItem(STORAGE_SESSION_NONCE_KEY);
    sessionStorage.removeItem(STORAGE_LOCK_DEADLINE_KEY);
    localStorage.setItem(STORAGE_RECOVERY_FLAG_KEY, "1");
  } catch {
    // ignore storage errors
  }
  return next;
}

export function loadGuardConfig(): GuardConfig {
  runOneTimeGuardUnlock();
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_GUARD_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GuardConfig>;
    const dur = parsed.instantCodeDuration;
    const rad = parsed.gpsRadiusMeters;
    return {
      ...DEFAULT_GUARD_CONFIG,
      ...parsed,
      enabled: Boolean(parsed.enabled),
      mode: parsed.mode === "seniors" ? "seniors" : "young",
      requirePersonalPin: parsed.requirePersonalPin !== false,
      requirePostalCode: parsed.requirePostalCode !== false,
      requirePhoneLast3: parsed.requirePhoneLast3 !== false,
      requireInstantCode: parsed.requireInstantCode !== false,
      requireSlider: parsed.requireSlider !== false,
      pinHash: typeof parsed.pinHash === "string" ? parsed.pinHash : "",
      pinSalt: typeof parsed.pinSalt === "string" ? parsed.pinSalt : "",
      pinFormat: parsed.pinFormat === "hash_at" ? "hash_at" : "at_hash",
      instantCodeDuration: dur === 40 || dur === 50 ? dur : 30,
      autoLockMinutes:
        typeof parsed.autoLockMinutes === "number" && parsed.autoLockMinutes >= 0
          ? parsed.autoLockMinutes
          : 10,
      gpsEnabled: Boolean(parsed.gpsEnabled),
      gpsLat: typeof parsed.gpsLat === "number" ? parsed.gpsLat : null,
      gpsLng: typeof parsed.gpsLng === "number" ? parsed.gpsLng : null,
      gpsRadiusMeters: rad === 500 || rad === 10000 ? rad : 2000,
      failedAttempts:
        typeof parsed.failedAttempts === "number" ? parsed.failedAttempts : 0,
      lockoutUntil:
        typeof parsed.lockoutUntil === "number" ? parsed.lockoutUntil : 0,
      recoveryRequired: Boolean(parsed.recoveryRequired),
    };
  } catch {
    return { ...DEFAULT_GUARD_CONFIG };
  }
}

export function saveGuardConfig(cfg: GuardConfig, appName = "AMIGO1"): void {
  try {
    const payload: GuardConfig = { ...cfg, appName };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(payload));
    localStorage.setItem(STORAGE_APP_SEAL_KEY, appName);
  } catch {
    // ignore storage errors
  }
}

export function detectProtectionChoice(cfg: GuardConfig): ProtectionChoice | null {
  if (!cfg.enabled) return null;
  if (cfg.mode === "seniors") return "guard_biometric";
  if (
    !cfg.requirePersonalPin &&
    !cfg.requirePostalCode &&
    !cfg.requirePhoneLast3 &&
    !cfg.requireInstantCode
  ) {
    return "guard_manual";
  }
  const onlyPin =
    cfg.requirePersonalPin !== false &&
    cfg.requirePostalCode === false &&
    cfg.requirePhoneLast3 === false &&
    cfg.requireInstantCode === false &&
    cfg.requireSlider === false;
  if (onlyPin) return "app_code_only";
  return "guard_code";
}

export function hasRegisteredPersonalPin(cfg: GuardConfig): boolean {
  return Boolean(cfg.pinHash && cfg.pinSalt);
}

export function clearPersonalPinOnConfig(cfg: GuardConfig): GuardConfig {
  const disablePinOnly =
    detectProtectionChoice(cfg) === "app_code_only";
  return {
    ...cfg,
    enabled: disablePinOnly ? false : cfg.enabled,
    requirePersonalPin: false,
    pinHash: "",
    pinSalt: "",
    failedAttempts: 0,
    lockoutUntil: 0,
    recoveryRequired: false,
  };
}

export async function setPersonalPinOnConfig(
  cfg: GuardConfig,
  pinDigits: string,
  format: PinFormat = cfg.pinFormat || "at_hash"
): Promise<GuardConfig> {
  const clean = normalizeDigits(pinDigits).slice(0, 6);
  const salt = createSalt();
  const formatted = formatPinWithWrapper(clean, format);
  const hash = await hashSecret(formatted, salt);
  return {
    ...cfg,
    pinHash: hash,
    pinSalt: salt,
    pinFormat: format,
  };
}

export async function verifyPersonalPin(
  cfg: GuardConfig,
  attemptDigits: string,
  attemptFormat: PinFormat = cfg.pinFormat || "at_hash"
): Promise<boolean> {
  if (!hasRegisteredPersonalPin(cfg)) return false;
  const clean = normalizeDigits(attemptDigits).slice(0, 6);
  if (!clean) return false;
  // Primary check: chosen wrapper format (@1234# or #1234@)
  const formatted = formatPinWithWrapper(clean, attemptFormat);
  const primaryHash = await hashSecret(formatted, cfg.pinSalt);
  if (primaryHash === cfg.pinHash) return true;
  // Backward-compatible check for legacy codes saved without wrapper symbols
  const legacyRawHash = await hashSecret(clean, cfg.pinSalt);
  if (legacyRawHash === cfg.pinHash) return true;
  return false;
}

export function hasSavedPattern(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_PATTERN_KEY));
  } catch {
    return false;
  }
}

export async function saveGuardPattern(pattern: string): Promise<void> {
  try {
    const salt = createSalt();
    const hash = await hashSecret(pattern.trim(), salt);
    const record: StoredPatternRecord = { hash, salt };
    localStorage.setItem(STORAGE_PATTERN_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export async function verifyGuardPattern(attempt: string): Promise<boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_PATTERN_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredPatternRecord>;
    if (!parsed.hash || !parsed.salt) return false;
    const candidate = await hashSecret(attempt.trim(), parsed.salt);
    return candidate === parsed.hash;
  } catch {
    return false;
  }
}

export function clearGuardPattern(): void {
  try {
    localStorage.removeItem(STORAGE_PATTERN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function grantSessionUnlockProof(autoLockMinutes = 10): void {
  try {
    const nonce = createSalt();
    sessionStorage.setItem(STORAGE_UNLOCKED_KEY, "1");
    sessionStorage.setItem(STORAGE_SESSION_NONCE_KEY, nonce);
    if (autoLockMinutes > 0) {
      sessionStorage.setItem(
        STORAGE_LOCK_DEADLINE_KEY,
        String(Date.now() + autoLockMinutes * 60 * 1000)
      );
    } else {
      sessionStorage.removeItem(STORAGE_LOCK_DEADLINE_KEY);
    }
    localStorage.removeItem(STORAGE_MANUAL_LOCK_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearSessionUnlockProof(): void {
  try {
    sessionStorage.removeItem(STORAGE_UNLOCKED_KEY);
    sessionStorage.removeItem(STORAGE_SESSION_NONCE_KEY);
    sessionStorage.removeItem(STORAGE_LOCK_DEADLINE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isSessionUnlocked(cfg: GuardConfig): boolean {
  if (!cfg.enabled) return true;
  // Never permanently trap the user if no secret was saved for the active mode
  const needsAnyPin = cfg.requirePersonalPin && cfg.mode !== "seniors";
  const hasAnyOtherCheck =
    cfg.requireInstantCode ||
    cfg.requireSlider ||
    cfg.requirePostalCode ||
    cfg.requirePhoneLast3;
  if (cfg.mode === "seniors" && !hasSavedPattern() && !cfg.requireSlider) {
    return true;
  }
  if (needsAnyPin && !hasRegisteredPersonalPin(cfg) && !hasAnyOtherCheck) {
    return true;
  }
  try {
    if (localStorage.getItem(STORAGE_MANUAL_LOCK_KEY) === "1") return false;
    if (sessionStorage.getItem(STORAGE_UNLOCKED_KEY) !== "1") return false;
    if (!sessionStorage.getItem(STORAGE_SESSION_NONCE_KEY)) return false;
    const deadlineRaw = sessionStorage.getItem(STORAGE_LOCK_DEADLINE_KEY);
    if (deadlineRaw) {
      const deadline = Number(deadlineRaw);
      if (Number.isFinite(deadline) && Date.now() > deadline) {
        clearSessionUnlockProof();
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
