import { useEffect, useState, useRef } from "react";
import { watchEvents, type EventItem } from "@/firebase/events";
import { chooseEvent, eventPreference } from "@/lib/selection";
export function useEventList(uid: string) {
  const [state, set] = useState<{
    uid: string;
    items: EventItem[];
    selected: string;
    failed: boolean;
  }>();
  const preference = useRef("");
  useEffect(() => {
    if (!uid) {
      set(undefined);
      return;
    }
    let active = true;
    preference.current = eventPreference(uid);
    const stop = watchEvents(
      uid,
      (items) => {
        if (!active) return;
        const selected = chooseEvent(
          items.map((i) => i.id),
          preference.current,
        );
        preference.current = selected;
        eventPreference(uid, selected);
        set({ uid, items, selected, failed: false });
      },
      () => {
        if (active) set({ uid, items: [], selected: "", failed: true });
      },
    );
    return () => {
      active = false;
      stop();
    };
  }, [uid]);
  function select(id: string) {
    preference.current = id;
    eventPreference(uid, id);
    set((prev) => (prev?.uid === uid ? { ...prev, selected: id } : prev));
  }
  return { state: state?.uid === uid ? state : undefined, select };
}
