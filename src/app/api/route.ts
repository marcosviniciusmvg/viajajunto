import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { randomBytes } from "node:crypto";
import { check, validate, Problem } from "../../lib/validate";
import type { Trip, Member } from "../../lib/calc";

type RecordData = {
  owner: string;
  roles: Member[];
  members: string[];
  rev: number;
  data: Trip;
  key?: string | null;
  expiresAt?: number | null;
};
const respond = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  try {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    check(projectId, "Configure o Firebase.", 503);
    const app = getApps()[0] ?? initializeApp({ projectId });
    const auth = getAuth(app),
      db = getFirestore(app),
      events = db.collection("viajaJuntoEvents");
    const raw = await req.text();
    check(Buffer.byteLength(raw) < 800000, "Evento muito grande.", 413);
    const { op, id, rev, data, key, days, email, role } = JSON.parse(raw);
    if (op === "public") {
      check(typeof key === "string" && /^[0-9a-f]{48}$/.test(key));
      const found = await events.where("key", "==", key).limit(1).get();
      check(!found.empty, "Link inválido ou revogado.");
      const event = found.docs[0].data() as RecordData;
      check(
        event.expiresAt && event.expiresAt > Date.now(),
        "Link expirado. Solicite outro ao proprietário.",
        410,
      );
      return respond({
        data: event.data,
        expiresAt: event.expiresAt,
        rev: event.rev,
      });
    }
    const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    check(token, "Entre na sua conta.", 401);
    const user = await auth.verifyIdToken(token, true).catch(() => null);
    check(user, "Entre novamente.", 401);
    check(user.email_verified, "Confirme seu e-mail.");
    const uid = user.uid;
    if (op === "list") {
      const result = await events
        .where("members", "array-contains", uid)
        .select("data.name")
        .get();
      return respond(
        result.docs.map((doc) => ({ id: doc.id, name: doc.get("data.name") })),
      );
    }
    if (op === "create") {
      validate(data);
      const ref = await events.add({
        data,
        owner: uid,
        roles: [],
        members: [uid],
        rev: 1,
      });
      return respond({ id: ref.id });
    }
    check(typeof id === "string" && /^[a-zA-Z0-9]{20}$/.test(id));
    const ref = events.doc(id);
    return respond(
      await db.runTransaction(async (tx) => {
        const event = (await tx.get(ref)).data() as RecordData | undefined;
        check(event);
        const owner = event.owner === uid;
        const access = owner
          ? "owner"
          : event.roles.find((m) => m.uid === uid)?.role;
        check(access);
        if (op === "read")
          return {
            data: event.data,
            access,
            rev: event.rev,
            ...(owner && {
              roles: event.roles,
              key:
                event.expiresAt && event.expiresAt > Date.now()
                  ? event.key
                  : null,
              expiresAt: event.expiresAt,
            }),
          };
        check(event.rev === rev, "O evento mudou. Atualize a página.", 409);
        const patch: Partial<RecordData> = { rev: rev + 1 };
        if (op === "save") {
          check(owner || access === "editor");
          validate(data, event.data);
          patch.data = data;
        } else {
          check(owner);
          if (op === "grant") {
            check(
              ["editor", "viewer", "remove"].includes(role) &&
                typeof email === "string",
            );
            const existing = event.roles.find((m) => m.email === email);
            const target =
              role === "remove"
                ? existing
                : await auth.getUserByEmail(email).catch(() => null);
            check(
              target?.email && target.uid !== uid,
              "Informe outro e-mail cadastrado.",
              400,
            );
            patch.roles = event.roles.filter((m) => m.uid !== target.uid);
            if (role !== "remove")
              patch.roles.push({ uid: target.uid, email: target.email, role });
            patch.members = [uid, ...patch.roles.map((m) => m.uid)];
          } else {
            check(
              op === "revoke" || (op === "share" && [7, 30].includes(days)),
              "Prazo inválido.",
              400,
            );
            patch.key = op === "share" ? randomBytes(24).toString("hex") : null;
            patch.expiresAt =
              op === "share" ? Date.now() + days * 86400000 : null;
          }
        }
        tx.update(ref, patch);
        return {};
      }),
    );
  } catch (err) {
    if (err instanceof Problem)
      return respond({ error: err.message }, err.status);
    if (err instanceof TypeError || err instanceof SyntaxError)
      return respond({ error: "Dados inválidos." }, 400);
    console.error("Falha no Firestore", (err as { code?: string }).code);
    return respond({ error: "Firebase indisponível." }, 503);
  }
}
