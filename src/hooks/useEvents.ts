import { parseLink } from "@/lib/sharing";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { useEventList } from "./useEventList";
import type { View } from "@/lib/calc";
import { watchLink, changeEvent, type Change } from "@/firebase/events";
const blank: View = {
  data: { name: "", groups: [], entries: [], categories: [] },
  rev: 0,
};
export function useEvents() {
  const { user, ready: authReady, guest, error } = useApp();
  const uid = authReady && !guest && user?.emailVerified ? user.uid : "";
  const { state, select } = useEventList(uid);
  const [shared, setShared] = useState<View>();
  const [message, note] = useState("");
  const [expired, setExpired] = useState("");
  const events = state?.items ?? [];
  const id = state?.selected ?? "";
  const item = events.find((e) => e.id === id);
  const current = useMemo(() => {
    try {
      return item?.view();
    } catch {
      return undefined;
    }
  }, [item]);
  const loadFailed = !!state?.failed || !!(item && !current);
  const view = guest ? (shared ?? blank) : (current ?? blank);
  const ready =
    authReady && (guest ? !!shared : !uid || (!!state && (!id || !!item)));
  useEffect(() => {
    note("");
    setExpired("");
  }, [user, guest]);
  useEffect(() => {
    if (!guest) return;
    let active = true;
    const stop = watchLink(
      parseLink(location.hash)?.key ?? "",
      (v) => {
        if (active) setShared(v);
      },
      () => {
        if (active) setShared(blank);
      },
    );
    return () => {
      active = false;
      stop?.();
    };
  }, [guest]);
  useEffect(() => {
    const end = view.expiresAt;
    if (!end || (!guest && !view.key)) return;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const left = end! - Date.now();
      if (left > 0) timer = setTimeout(tick, Math.min(left, 3600000));
      else if (guest) setShared(blank);
      else setExpired(view.key!);
    }
    tick();
    return () => clearTimeout(timer);
  }, [guest, view.key, view.expiresAt]);
  const notice =
    guest && !view.rev
      ? "Link inválido, expirado ou revogado. Solicite outro ao proprietário."
      : loadFailed
        ? "Login concluído. Não foi possível carregar os eventos. Verifique a conexão e as permissões do Firestore."
        : message || error || "";
  async function change(action: Change) {
    await changeEvent(id, view.rev, action);
  }
  return {
    loadFailed,
    events,
    id: loadFailed ? "" : id,
    view: expired && view.key === expired ? { ...view, key: undefined } : view,
    notice,
    note,
    select,
    change,
    ready,
  };
}
