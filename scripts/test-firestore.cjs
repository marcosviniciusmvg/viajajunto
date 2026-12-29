const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  serverTimestamp,
  writeBatch,
  Timestamp,
  setLogLevel,
} = require("firebase/firestore");
const fs = require("node:fs");
const assert = require("node:assert/strict");
async function test() {
  setLogLevel("error");
  const env = await initializeTestEnvironment({
    projectId: "demo-viaja-junto-deploy",
    firestore: {
      host: "127.0.0.1",
      port: 8391,
      rules: fs.readFileSync("firestore.rules", "utf8"),
    },
  });
  const user = (uid, verified = true) =>
    env
      .authenticatedContext(uid, {
        email: uid + "@example.org",
        email_verified: verified,
      })
      .firestore();
  const a = user("owner"),
    b = user("editor"),
    c = user("viewer"),
    x = user("outsider"),
    anon = env.unauthenticatedContext().firestore();
  const event = (db) => doc(db, "viajaJuntoEvents", "test");
  const token = "a".repeat(48);
  const link = (db, key = token) => doc(db, "viajaJuntoLinks", key);
  const m = {
    data: { name: "Viagem", groups: [], categories: [], entries: [] },
    owner: "owner",
    members: ["owner"],
    roles: [],
    access: {},
    rev: 1,
  };
  try {
    await env.clearFirestore();
    await assertFails(setDoc(event(user("owner", false)), m));
    await assertSucceeds(setDoc(event(a), m));
    await assertFails(getDoc(event(anon)));
    await assertFails(getDoc(event(x)));
    await assertFails(getDocs(collection(a, "viajaJuntoEvents")));
    await assertSucceeds(
      getDocs(
        query(
          collection(a, "viajaJuntoEvents"),
          where("members", "array-contains", "owner"),
        ),
      ),
    );
    const profiles = "viajaJuntoProfiles";
    await assertSucceeds(
      setDoc(doc(b, profiles, "editor@example.org"), { uid: "editor" }),
    );
    await assertFails(
      setDoc(doc(x, profiles, "editor@example.org"), { uid: "outsider" }),
    );
    await assertFails(getDocs(collection(a, profiles)));
    await assertFails(getDoc(doc(anon, profiles, "editor@example.org")));
    await assertSucceeds(
      updateDoc(event(a), {
        members: ["owner", "editor", "viewer"],
        access: { editor: "editor", viewer: "viewer" },
        rev: 2,
      }),
    );
    await assertSucceeds(getDoc(event(c)));
    const change = { data: { ...m.data, name: "Atualizado" }, rev: 3 };
    for (const db of [c, x, anon])
      await assertFails(updateDoc(event(db), change));
    await assertFails(updateDoc(event(b), { owner: "editor", rev: 3 }));
    await assertFails(
      updateDoc(event(b), {
        access: { editor: "editor", viewer: "editor" },
        rev: 3,
      }),
    );
    await assertSucceeds(updateDoc(event(b), change));
    await assertFails(updateDoc(event(b), change));
    function share(db, key, rev, days, data, created = serverTimestamp()) {
      const batch = writeBatch(db);
      batch.update(event(db), { rev, created, days, key });
      batch.set(link(db, key), { eventId: "test", data, created, days });
      return batch.commit();
    }
    await assertFails(share(b, token, 4, 7, change.data));
    await assertFails(share(a, token, 4, 31, change.data));
    await assertFails(
      share(
        a,
        token,
        4,
        7,
        change.data,
        Timestamp.fromMillis(Date.now() + 86400000),
      ),
    );
    await assertSucceeds(share(a, token, 4, 7, change.data));
    const json = (await assertSucceeds(getDoc(link(anon)))).data();
    assert.deepEqual(Object.keys(json).sort(), [
      "created",
      "data",
      "days",
      "eventId",
    ]);
    await assertFails(getDocs(collection(anon, "viajaJuntoLinks")));
    await assertFails(deleteDoc(link(anon)));
    await assertFails(updateDoc(link(b), { days: 30 }));
    await assertFails(updateDoc(event(b), { data: m.data, rev: 5 }));
    const save = writeBatch(b);
    save.update(event(b), { data: m.data, rev: 5 });
    save.update(link(b), { data: m.data });
    await assertSucceeds(save.commit());
    assert.equal((await getDoc(link(anon))).data().data.name, "Viagem");
    const rotated = "b".repeat(48);
    await assertSucceeds(share(a, rotated, 6, 30, m.data));
    await assertFails(getDoc(link(anon)));
    await assertSucceeds(getDoc(link(anon, rotated)));
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const created = Timestamp.fromMillis(Date.now() - 31 * 86400000);
      await updateDoc(link(db, rotated), { created });
      await updateDoc(event(db), { created });
    });
    await assertFails(getDoc(link(anon, rotated)));
    const revoke = writeBatch(a);
    revoke.update(event(a), { rev: 7, key: null, days: null, created: null });
    revoke.delete(link(a, rotated));
    await assertSucceeds(revoke.commit());
    await assertFails(getDoc(link(anon, rotated)));
    console.log(
      "OK: autenticação, perfis, papéis, versão, espelho público, expiração, rotação e revogação",
    );
  } finally {
    await env.cleanup();
  }
}
test()
  .then(() => require("../tests/firebase.cjs")())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
