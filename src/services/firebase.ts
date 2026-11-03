import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

// Validate connection to Firestore on boot
async function testConnection() {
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
testConnection();

const googleProvider = new GoogleAuthProvider();

export interface NovaCreationRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  modality:
    | "image"
    | "video"
    | "audio_transcription"
    | "music"
    | "live_voice"
    | "scene_3d";
  title: string;
  prompt: string;
  modelUsed: string;
  aspectRatio: "1:1" | "16:9" | "9:16" | "none";
  outputSummary: string;
  createdAt?: any;
  updatedAt?: any;
}

export async function signInWithFirebaseGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (user) {
      await syncUserProfileToFirestore(user);
    }
    return user;
  } catch (error: any) {
    if (
      error?.code === "auth/popup-closed-by-user" ||
      error?.code === "auth/cancelled-popup-request" ||
      error?.message?.includes("popup-closed-by-user")
    ) {
      return null;
    }
    console.error("Firebase Google sign-in error:", error);
    throw error;
  }
}

export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfileToFirestore(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email || "Nova Creator")
      .trim()
      .slice(0, 120);
    const email = (user.email || "creator@nova.local").trim().slice(0, 254);
    const role =
      email === "suwapat787@gmail.com" ? ("admin" as const) : ("creator" as const);

    if (!snap.exists()) {
      const payload: Record<string, any> = {
        uid: user.uid.slice(0, 128),
        displayName,
        email,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        payload.photoURL = user.photoURL.slice(0, 1024);
      }
      await setDoc(userRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveNovaCreationToFirestore(input: {
  modality: NovaCreationRecord["modality"];
  title: string;
  prompt: string;
  modelUsed: string;
  aspectRatio?: "1:1" | "16:9" | "9:16" | "none";
  outputSummary: string;
}): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;

  const cleanId = `nc_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const path = `nova_creations/${cleanId}`;

  const payload = {
    id: cleanId.slice(0, 128),
    ownerId: currentUser.uid.slice(0, 128),
    ownerName: (
      currentUser.displayName ||
      currentUser.email ||
      "Nova Creator"
    ).slice(0, 120),
    modality: input.modality,
    title: (input.title || "Untitled Creation").trim().slice(0, 200),
    prompt: (input.prompt || "Prompt").trim().slice(0, 2000),
    modelUsed: (input.modelUsed || "gemini").trim().slice(0, 100),
    aspectRatio: input.aspectRatio || "none",
    outputSummary: (input.outputSummary || "Generated output")
      .trim()
      .slice(0, 4000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "nova_creations", cleanId), payload);
    return cleanId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteNovaCreationFromFirestore(
  creationId: string
): Promise<void> {
  const path = `nova_creations/${creationId}`;
  try {
    await deleteDoc(doc(db, "nova_creations", creationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToUserNovaCreations(
  uid: string,
  onUpdate: (items: NovaCreationRecord[]) => void
) {
  const path = "nova_creations";
  const q = query(collection(db, path), where("ownerId", "==", uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: NovaCreationRecord[] = [];
      snapshot.forEach((docSnap) => {
        records.push(docSnap.data() as NovaCreationRecord);
      });
      onUpdate(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export { onAuthStateChanged, type User };
