import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { type View } from "@/lib/calc";
import {
  listEvents,
  readEvent,
  changeEvent,
  watchLink,
  type Change,
} from "@/firebase/events";

const blank: View = {
  data: { name: "", groups: [], entries: [], categories: [] },
  rev: 0,
};
export function useEvents() {
  const { user, ready: authReady, guest, error } = useApp();
  const [events, setEvents] = useState<{ id: string; name: string }[]>([]);
  const [id, setId] = useState(""),
    [view, setView] = useState(blank);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, note] = useState(""),
    [ready, setReady] = useState(false);
  const generation = useRef(0);
  const refresh = useCallback(async (selected = "") => {
    const epoch = ++generation.current;
    const list = await listEvents();
    const current = list.find((e) => e.id === selected) ?? list[0];
    const v = current ? await readEvent(current.id) : blank;
    if (epoch !== generation.current) return;
    setEvents(list);
    setId(current?.id ?? "");
    setView(v);
  }, []);
  useEffect(() => {
    if (!authReady) return;
    setReady(false);
    setLoadFailed(false);
    setId("");
    setEvents([]);
    setView(blank);
    note(error ?? "");
    if (guest) {
      const invalid = () => {
        setView(blank);
        note(
          "Link inválido, expirado ou revogado. Solicite outro ao proprietário.",
        );
        setReady(true);
      };
      return watchLink(
        location.hash.slice(1),
        (v) => {
          setView(v);
          setReady(true);
        },
        invalid,
      );
    }
    let active = true;
    if (!user?.emailVerified) setReady(true);
    else
      refresh()
        .catch(() => {
          if (active) setLoadFailed(true);
          if (active)
            note(
              "Login concluído. Não foi possível carregar os eventos. Verifique a conexão e as permissões do Firestore.",
            );
        })
        .finally(() => {
          if (active) setReady(true);
        });
    return () => {
      active = false;
      generation.current++;
    };
  }, [authReady, user, guest, refresh, error]);
  useEffect(() => {
    const end = view.expiresAt;
    if (!end || (!guest && !view.key)) return;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const left = end! - Date.now();
      if (left > 0) timer = setTimeout(tick, Math.min(left, 3600000));
      else if (guest) {
        setView(blank);
        note("Link expirado. Solicite outro ao proprietário.");
      } else setView((v) => ({ ...v, key: undefined }));
    }
    tick();
    return () => clearTimeout(timer);
  }, [view, guest]);
  async function change(action: Change) {
    await changeEvent(id, view.rev, action);
    await refresh(id);
  }
  return { loadFailed, events, id, view, notice, note, refresh, change, ready };
}
