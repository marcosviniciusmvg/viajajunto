import { getApps, initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
export const local = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
export function client() {
  const app =
    getApps()[0] ??
    initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    });
  const auth = getAuth(app);
  if (local && !auth.emulatorConfig)
    connectAuthEmulator(auth, "http://127.0.0.1:9388", {
      disableWarnings: true,
    });
  auth.languageCode = "pt-BR";
  return auth;
}
