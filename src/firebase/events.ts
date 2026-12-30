import {
  addDoc,
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  query,
  where,
  runTransaction,
  setDoc,
  serverTimestamp,
  onSnapshot,
  Timestamp,
} from "firebase/firestore";
import { database, client } from "./index";
import { validate } from "../lib/validate";
import type { Trip, Member, View } from "../lib/calc";

type EventRecord = {
  data: Trip;
  owner: string;
  members: string[];
  roles: Member[];
  rev: number;
  access?: Record<string, string>;
  key?: string | null;
  created?: Timestamp;
  days?: number;
};
export type Change =
  | { op: "save"; data: Trip }
  | { op: "grant"; email: string; role: Member["role"] | "remove" }
  | { op: "share"; days: number }
  | { op: "revoke" };
const events = () => collection(database(), "viajaJuntoEvents");
const link = (key: string) => doc(database(), "viajaJuntoLinks", key);
const profile = (email: string) =>
  doc(database(), "viajaJuntoProfiles", email.trim().toLowerCase());
const expires = (e: { created?: Timestamp; days?: number }) =>
  e.created && e.days ? e.created.toMillis() + e.days * 86400000 : undefined;
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
function account() {
  const u = client().currentUser;
  if (!u?.emailVerified || !u.email)
    throw Error("Confirme seu e-mail para continuar.");
  return { uid: u.uid, email: u.email };
}
export async function registerProfile() {
  const { uid, email } = account();
  const ref = profile(email);
  if ((await getDocFromServer(ref)).data()?.uid !== uid)
    await setDoc(ref, { uid });
}
export async function listEvents() {
  const { uid } = account();
  const result = await getDocsFromServer(
    query(events(), where("members", "array-contains", uid)),
  );
  return result.docs.map((d) => ({
    id: d.id,
    name: String(d.get("data.name")),
  }));
}
export async function readEvent(id: string): Promise<View> {
  const { uid } = account();
  const event = (
    await getDocFromServer(doc(events(), id))
  ).data() as EventRecord;
  return toView(event, uid);
}
export type EventItem = { id: string; name: string; view: () => View };
export function watchEvents(
  uid: string,
  show: (items: EventItem[]) => void,
  fail: () => void,
) {
  return onSnapshot(
    query(events(), where("members", "array-contains", uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites)
        return;
      show(
        snapshot.docs.map((item) => ({
          id: item.id,
          name: String(item.get("data.name")),
          view: () => toView(item.data() as EventRecord, uid),
        })),
      );
    },
    fail,
  );
}
function toView(event: EventRecord, uid: string): View {
  if (!event) throw Error("Evento indisponível.");
  validate(event.data);
  const owner = event.owner === uid;
  const expiresAt = expires(event);
  return {
    data: event.data,
    rev: event.rev,
    access: owner
      ? "owner"
      : event.access?.[uid] === "editor"
        ? "editor"
        : "viewer",
    ...(owner && {
      roles: event.roles,
      expiresAt,
      key:
        expiresAt && expiresAt > Date.now()
          ? (event.key ?? undefined)
          : undefined,
    }),
  };
}
export function watchLink(
  key: string,
  show: (v: View) => void,
  invalid: () => void,
) {
  if (!/^[a-f0-9]{48}$/.test(key)) {
    invalid();
    return;
  }
  return onSnapshot(
    link(key),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const record = snap.data();
      if (!record || !expires(record)) return invalid();
      try {
        validate(record.data);
        show({
          eventId: record.eventId,
          data: record.data,
          rev: 1,
          expiresAt: expires(record),
        });
      } catch {
        invalid();
      }
    },
    invalid,
  );
}
export async function createEvent(data: Trip) {
  const { uid } = account();
  validate(data);
  return addDoc(events(), {
    data,
    owner: uid,
    roles: [],
    members: [uid],
    access: {},
    rev: 1,
  });
}
export async function changeEvent(id: string, rev: number, change: Change) {
  const { uid } = account();
  const ref = doc(events(), id);
  await runTransaction(database(), async (tx) => {
    const e = (await tx.get(ref)).data() as EventRecord;
    if (!e || e.rev !== rev)
      throw Error(
        "O evento mudou. Confira os dados atualizados antes de editar.",
      );
    if (change.op === "save") {
      validate(change.data, e.data);
      tx.update(ref, { data: change.data, rev: rev + 1 });
      if (e.key && e.created && e.days)
        tx.set(link(e.key), {
          eventId: id,
          data: change.data,
          created: e.created,
          days: e.days,
        });
      return;
    }
    if (uid !== e.owner)
      throw Error("Somente o proprietário pode alterar acessos.");
    if (change.op === "grant") {
      const email = change.email.trim().toLowerCase();
      const existing = e.roles.find((m) => m.email.toLowerCase() === email);
      const target =
        change.role === "remove"
          ? existing?.uid
          : (await tx.get(profile(email))).data()?.uid;
      if (!target || target === uid)
        throw Error(
          "Informe outro e-mail confirmado que já entrou no Viaja Junto.",
        );
      const roles = e.roles.filter(
        (m) => m.uid !== target && m.email.toLowerCase() !== email,
      );
      if (change.role !== "remove")
        roles.push({ uid: target, email, role: change.role });
      tx.update(ref, {
        roles,
        members: [uid, ...roles.map((m) => m.uid)],
        access: Object.fromEntries(roles.map((m) => [m.uid, m.role])),
        rev: rev + 1,
      });
      return;
    }
    if (e.key && e.created) tx.delete(link(e.key));
    if (change.op === "revoke")
      tx.update(ref, { key: null, created: null, days: null, rev: rev + 1 });
    else {
      const key = newKey(),
        created = serverTimestamp(),
        days = change.days;
      tx.update(ref, { key, created, days, rev: rev + 1 });
      tx.set(link(key), { eventId: id, data: e.data, created, days });
    }
  });
}
