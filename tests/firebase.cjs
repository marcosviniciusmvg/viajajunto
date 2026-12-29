const assert = require("node:assert/strict");
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9388";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8388";
const app = require("firebase-admin/app").initializeApp({
  projectId: "demo-viaja-junto",
});
const auth = require("firebase-admin/auth").getAuth(app);
const db = require("firebase-admin/firestore").getFirestore(app);
let id,
  rev = 1;
const users = [];
async function account() {
  const email = crypto.randomUUID() + "@example.org",
    password = crypto.randomUUID();
  const user = await auth.createUser({ email, password, emailVerified: true });
  users.push(user.uid);
  const r = await fetch(
    "http://127.0.0.1:9388/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const { idToken } = await r.json();
  assert.ok(idToken);
  return { email, idToken };
}
async function call(user, op, args = {}, status = 200) {
  const r = await fetch("http://127.0.0.1:3088/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(user && { Authorization: "Bearer " + user.idToken }),
    },
    body: JSON.stringify({ id, rev, op, ...args }),
  });
  const result = await r.json();
  assert.equal(r.status, status, op + " " + result.error);
  return result;
}
async function test() {
  const { demo } = await import("../src/lib/calc.ts");
  const a = await account(),
    b = await account();
  id = (await call(a, "create", { data: demo })).id;
  assert.ok((await call(a, "list")).some((e) => e.id === id));
  await call(b, "read", {}, 403);
  await call(a, "grant", { role: "viewer", email: b.email });
  rev++;
  assert.equal((await call(b, "read")).access, "viewer");
  await call(b, "save", { data: demo }, 403);
  await call(a, "grant", { role: "editor", email: b.email });
  rev++;
  await call(b, "save", { data: demo });
  rev++;
  await call(b, "share", { days: 7 }, 403);
  await call(a, "share", { days: 1 }, 400);
  for (const days of [7, 30]) {
    await call(a, "share", { days });
    rev++;
    const { key, expiresAt } = await call(a, "read");
    assert.ok(Math.abs(expiresAt - Date.now() - days * 86400000) < 30000);
    assert.deepEqual((await call(null, "public", { key })).data, demo);
    await call(null, "save", { key, data: demo }, 401);
    if (days === 7) {
      await db.collection("viajaJuntoEvents").doc(id).update({ expiresAt: 1 });
      await call(null, "public", { key }, 410);
    } else {
      await call(a, "revoke");
      rev++;
      await call(null, "public", { key }, 403);
    }
  }
  console.log("OK Firebase Auth, Firestore, permissões, expiração e revogação");
}
test()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (id) await db.collection("viajaJuntoEvents").doc(id).delete();
    for (const uid of users) await auth.deleteUser(uid);
    await db.terminate();
  });
