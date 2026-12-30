import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { local } from "@/firebase";
import { InstallApp } from "./InstallApp";
import type { FormEvent } from "react";
type Mode = "Entrar" | "Criar conta" | "Recuperar senha";
export function LoginScreen({
  mode,
  open,
  submit,
  notice,
  busy,
  googleLogin,
}: {
  mode: Mode;
  open: (mode: Mode) => void;
  submit: (ev: FormEvent<HTMLFormElement>) => void;
  notice: string;
  busy: boolean;
  googleLogin: () => void;
}) {
  const signupMode = mode === "Criar conta",
    recover = mode === "Recuperar senha";
  const google =
    typeof window !== "undefined" &&
    location.hostname === "www.viajajunto.devb.com.br" ? (
      <>
        <p>Para entrar com Google, abra o Viaja Junto sem www.</p>
        <Button asChild>
          <a href="https://viajajunto.devb.com.br/">
            Abrir viajajunto.devb.com.br
          </a>
        </Button>
      </>
    ) : (
      <Button type="button" disabled={busy} onClick={() => googleLogin}>
        Entrar com Google
      </Button>
    );
  return (
    <main className="login">
      <div>
        <img src="/viaja-junto.svg?v=horizonte1" width="252" alt="Viaja Junto" />
        {local && <small>Ambiente de teste</small>}
        <div className="panel">
          {!recover && (
            <>
              {google}
              <p className="divider">ou use seu e-mail</p>
              <div className="modes">
                {(["Entrar", "Criar conta"] as const).map((m) => (
                  <Button
                    key={m}
                    disabled={busy}
                    aria-pressed={mode === m}
                    onClick={() => open(m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            </>
          )}
          <form key={mode} onSubmit={submit}>
            <h1>
              {recover
                ? "Recuperar senha"
                : signupMode
                  ? "Crie sua conta"
                  : "Acesse sua conta"}
            </h1>
            <label>
              E-mail
              <Input
                autoComplete="email"
                type="email"
                name="email"
                placeholder="seu@email.com"
                required
              />
            </label>
            {!recover && (
              <label>
                Senha
                <Input
                  name="password"
                  type="password"
                  autoComplete={
                    signupMode ? "new-password" : "current-password"
                  }
                  minLength={6}
                  placeholder={
                    signupMode ? "Pelo menos 6 caracteres" : "Sua senha"
                  }
                  required
                />
              </label>
            )}
            {notice && <p role="alert">{notice}</p>}
            <Button className="primary" disabled={busy} type="submit">
              {busy ? "Aguarde…" : recover ? "Enviar link" : mode}
            </Button>
            {!signupMode && (
              <Button
                type="button"
                disabled={busy}
                variant="ghost"
                onClick={() => open(recover ? "Entrar" : "Recuperar senha")}
              >
                {recover ? "Voltar para entrar" : "Esqueci minha senha"}
              </Button>
            )}
          </form>
        </div>
        <InstallApp />
        <small style={{ marginTop: 10 }}>
          Versão {process.env.APP_VERSION}
        </small>
      </div>
    </main>
  );
}
