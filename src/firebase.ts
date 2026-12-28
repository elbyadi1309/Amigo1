import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import type { AccountProfile } from "./utils/smartGuardPin";

const app = initializeApp(firebaseConfig);

// CRITICAL: Always pass the named Firestore database ID explicitly.
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export const PROFILE_CONSTRAINTS = {
  fullNameMin: 2,
  fullNameMax: 100,
  phoneMin: 6,
  phoneMax: 32,
  phonePattern: /^[0-9+()\s-]+$/,
  postalCodeMin: 3,
  postalCodeMax: 16,
  postalCodePattern: /^[a-zA-Z0-9\s-]+$/,
  postalAddressMax: 240,
  emailMax: 254,
} as const;

export interface ProfileValidationErrors {
  fullName?: "required" | "invalid";
  phone?: "required" | "invalid";
  postalCode?: "required" | "invalid";
  postalAddress?: "tooLong";
}

export function validateProfileInput(input: {
  fullName: string;
  phone: string;
  postalCode: string;
  postalAddress?: string;
}): ProfileValidationErrors {
  const errors: ProfileValidationErrors = {};
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  const postalCode = input.postalCode.trim();
  const postalAddress = (input.postalAddress ?? "").trim();

  if (!fullName) {
    errors.fullName = "required";
  } else if (
    fullName.length < PROFILE_CONSTRAINTS.fullNameMin ||
    fullName.length > PROFILE_CONSTRAINTS.fullNameMax
  ) {
    errors.fullName = "invalid";
  }

  if (!phone) {
    errors.phone = "required";
  } else if (
    phone.length < PROFILE_CONSTRAINTS.phoneMin ||
    phone.length > PROFILE_CONSTRAINTS.phoneMax ||
    !PROFILE_CONSTRAINTS.phonePattern.test(phone)
  ) {
    errors.phone = "invalid";
  }

  if (!postalCode) {
    errors.postalCode = "required";
  } else if (
    postalCode.length < PROFILE_CONSTRAINTS.postalCodeMin ||
    postalCode.length > PROFILE_CONSTRAINTS.postalCodeMax ||
    !PROFILE_CONSTRAINTS.postalCodePattern.test(postalCode)
  ) {
    errors.postalCode = "invalid";
  }

  if (postalAddress.length > PROFILE_CONSTRAINTS.postalAddressMax) {
    errors.postalAddress = "tooLong";
  }

  return errors;
}

export function isProfileComplete(profile: AccountProfile | null): boolean {
  if (!profile) return false;
  const errors = validateProfileInput({
    fullName: profile.fullName,
    phone: profile.phone,
    postalCode: profile.postalCode ?? "",
    postalAddress: profile.postalAddress,
  });
  return Object.keys(errors).length === 0;
}

export function userProfileDocPath(uid: string): string {
  return `users/${uid}/private/profile`;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserProfileFromFirestore(
  uid: string
): Promise<AccountProfile | null> {
  const path = userProfileDocPath(uid);
  try {
    const snap = await getDoc(doc(db, "users", uid, "private", "profile"));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      fullName: typeof data.fullName === "string" ? data.fullName : "",
      phone: typeof data.phone === "string" ? data.phone : "",
      email: typeof data.email === "string" ? data.email : "",
      postalCode: typeof data.postalCode === "string" ? data.postalCode : "",
      postalAddress:
        typeof data.postalAddress === "string" ? data.postalAddress : "",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileToFirestore(
  user: User,
  input: {
    fullName: string;
    phone: string;
    postalCode: string;
    postalAddress?: string;
  },
  isExistingDoc: boolean
): Promise<AccountProfile> {
  const uid = user.uid;
  const email = (user.email ?? "").trim().slice(0, PROFILE_CONSTRAINTS.emailMax);
  const fullName = input.fullName
    .trim()
    .slice(0, PROFILE_CONSTRAINTS.fullNameMax);
  const phone = input.phone.trim().slice(0, PROFILE_CONSTRAINTS.phoneMax);
  const postalCode = input.postalCode
    .trim()
    .slice(0, PROFILE_CONSTRAINTS.postalCodeMax);
  const postalAddress = (input.postalAddress ?? "")
    .trim()
    .slice(0, PROFILE_CONSTRAINTS.postalAddressMax);

  const errors = validateProfileInput({
    fullName,
    phone,
    postalCode,
    postalAddress,
  });
  if (Object.keys(errors).length > 0) {
    throw new Error("INVALID_PROFILE_FIELDS");
  }

  const ref = doc(db, "users", uid, "private", "profile");
  const path = userProfileDocPath(uid);

  if (isExistingDoc) {
    try {
      await updateDoc(ref, {
        fullName,
        phone,
        postalCode,
        postalAddress,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        uid,
        email,
        fullName,
        phone,
        postalCode,
        postalAddress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return {
    fullName,
    phone,
    email,
    postalCode,
    postalAddress,
  };
}
