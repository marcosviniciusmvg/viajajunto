import { firebaseConfig } from "./config";
import { getApps, initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
export const local = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
export function client() {
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = getAuth(app);
  if (local && !auth.emulatorConfig)
    connectAuthEmulator(
      auth,
      "http://127.0.0.1:" + (process.env.NEXT_PUBLIC_AUTH_PORT || 9388),
      {
        disableWarnings: true,
      },
    );
  auth.languageCode = "pt-BR";
  return auth;
}
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
let store: Firestore | undefined;
export function database() {
  if (!store) {
    store = getFirestore(client().app);
    if (local)
      connectFirestoreEmulator(
        store,
        "127.0.0.1",
        Number(process.env.NEXT_PUBLIC_FIRESTORE_PORT || 8388),
      );
  }
  return store;
}
