"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { InstallProvider } from "@/components/InstallApp";
import { client } from "@/firebase";
import { registerProfile } from "@/firebase/events";
const actions = {
  login: (email: string, password: string) =>
    signInWithEmailAndPassword(client(), email, password),
  loginWithGoogle: () => signInWithPopup(client(), new GoogleAuthProvider()),
  logout: () => signOut(client()),
  reset: (email: string) => sendPasswordResetEmail(client(), email),
  signup: async (email: string, password: string) => {
    const { user } = await createUserWithEmailAndPassword(
      client(),
      email,
      password,
    );
    await sendEmailVerification(user);
  },
  resend: (user: User) => sendEmailVerification(user),
};
type Session = {
  user: User | null;
  ready: boolean;
  guest: boolean;
  error?: string;
};
const initial: Session = { user: null, ready: false, guest: false };
const Context = createContext({ ...initial, ...actions });
export const useApp = () => useContext(Context);
export function AppProvider({ children }: { children: ReactNode }) {
  const [session, set] = useState(initial);
  useEffect(() => {
    const reload = () => location.reload();
    window.addEventListener("hashchange", reload);
    let active = true;
    const guest = !!location.hash.slice(1);
    if (guest) set({ ...initial, guest: true, ready: true });
    const off = guest
      ? undefined
      : onAuthStateChanged(client(), async (user) => {
          let error: string | undefined;
          if (user?.emailVerified) {
            try {
              await registerProfile();
            } catch {
              error =
                "Não foi possível registrar seu perfil para convites. Atualize a página.";
            }
          }
          if (active && user === client().currentUser)
            set({ user, ready: true, guest: false, error });
        });
    return () => {
      active = false;
      off?.();
      window.removeEventListener("hashchange", reload);
    };
  }, []);
  return (
    <Context.Provider value={{ ...session, ...actions }}>
      <InstallProvider>{children}</InstallProvider>
    </Context.Provider>
  );
}
