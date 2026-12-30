import { AccountMenu } from "./Navigation";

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
        <img
          src="/viaja-junto.svg?v=horizonte1"
          width="218"
          height="40"
          alt="Viaja Junto"
        />
        <section>
          {local && <small>Ambiente de teste</small>}
          {guest ? (
            <small>Somente leitura</small>
          ) : user ? (
            <AccountMenu exit={() => run(logout)} />
          ) : null}
        </section>
      </div>
    </header>
  );
}
