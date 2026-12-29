import { InstallApp } from "./InstallApp";
import { Button } from "./ui/button";
import { useApp } from "@/contexts/AppContext";
import { local } from "@/firebase";
export function AppHeader({
  run,
}: {
  run: (action: () => Promise<unknown>) => Promise<void>;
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
              <InstallApp />
              <Button onClick={() => run(logout)}>Sair</Button>
            </>
          ) : null}
        </section>
      </div>
    </header>
  );
}
