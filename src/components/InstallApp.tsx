"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
type InstallEvent = Event & { prompt(): Promise<unknown> };
const Install = createContext<null | (() => void)>(null);
export function InstallProvider({ children }: { children: ReactNode }) {
  const pending = useRef<InstallEvent | null>(null);
  const help = useRef<HTMLDialogElement>(null);
  const [available, setAvailable] = useState(false);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)");
    const sync = () =>
      setAvailable(
        !standalone.matches &&
          !(navigator as Navigator & { standalone?: boolean }).standalone,
      );
    const offer = (event: Event) => {
      event.preventDefault();
      pending.current = event as InstallEvent;
      sync();
    };
    const installed = () => {
      pending.current = null;
      setAvailable(false);
      help.current?.close();
    };
    setApple(
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    );
    sync();
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    standalone.addEventListener("change", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
      standalone.removeEventListener("change", sync);
    };
  }, []);
  async function install() {
    const event = pending.current;
    pending.current = null;
    if (event) {
      try {
        await event.prompt();
        return;
      } catch {}
    }
    help.current?.showModal();
  }
  return (
    <Install.Provider value={available ? install : null}>
      {children}
      <dialog ref={help} aria-labelledby="installTitle">
        <h2 id="installTitle">Instalar Viaja Junto</h2>
        {apple ? (
          <p>
            No Safari, toque em Compartilhar e escolha{" "}
            <b>Adicionar à Tela de Início</b>. Ative “Abrir como App”, se
            aparecer, e toque em Adicionar.
          </p>
        ) : (
          <>
            <p>
              No Android, abra o menu do Chrome e toque em “Adicionar à tela
              inicial” ou “Instalar aplicativo”.
            </p>
            <p>
              No computador, procure o ícone de instalação na barra de endereços
              do Chrome ou Edge. Se não aparecer, confira se o app já está
              instalado.
            </p>
          </>
        )}
        <footer>
          <Button
            type="button"
            className="primary"
            onClick={() => help.current?.close()}
          >
            Fechar
          </Button>
        </footer>
      </dialog>
    </Install.Provider>
  );
}
export function InstallApp() {
  const install = useContext(Install);
  return install ? (
    <Button type="button" onClick={install}>
      <Download aria-hidden="true" />
      Instalar app
    </Button>
  ) : null;
}
