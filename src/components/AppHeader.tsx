import { Button } from "./ui/button";
import { useApp } from "@/contexts/AppContext";
import { local } from "@/firebase";
import type { ReactNode } from "react";
export function AppHeader({
  open,
  run,
  google,
}: {
  open: (name: "Entrar" | "Criar conta") => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
  google: ReactNode;
}) {
  const { user, guest, logout } = useApp();
  return (
    <header>
      <div>
        <img src="/viaja-junto.svg" width="218" height="40" alt="Viaja Junto" />
        <section>
          {local && <small>Ambiente de teste</small>}
          {guest ? (
            <small>Somente leitura</small>
          ) : user ? (
            <>
              <small>{user.email}</small>
              <Button onClick={() => run(logout)}>Sair</Button>
            </>
          ) : (
            <>
              {google}
              <Button onClick={() => open("Entrar")}>Entrar</Button>
              <Button className="primary" onClick={() => open("Criar conta")}>
                Criar conta
              </Button>
            </>
          )}
        </section>
      </div>
    </header>
  );
}
