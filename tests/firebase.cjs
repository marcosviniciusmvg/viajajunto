// Executado apenas no projeto descartável da firebase.deploy.json.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  applyActionCode,
  signOut,
  signInWithEmailAndPassword,
} = require("firebase/auth");
const { terminate } = require("firebase/firestore");
module.exports = async function () {
  const project = "demo-viaja-junto-deploy";
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8391");
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9391");
  Object.assign(process.env, {
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: project,
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key",
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
    NEXT_PUBLIC_AUTH_PORT: "9391",
    NEXT_PUBLIC_FIRESTORE_PORT: "8391",
  });
  execFileSync(process.execPath, [
    "node_modules/typescript/bin/tsc",
    "--target",
    "ES2022",
    "--module",
    "commonjs",
    "--skipLibCheck",
    "--outDir",
    ".cache/sdk",
    "src/firebase/events.ts",
  ]);
  const { client, database } = require("../.cache/sdk/firebase");
  const { demo } = require("../.cache/sdk/lib/calc");
  const {
    createEvent,
    readEvent,
    changeEvent,
    registerProfile,
    listEvents,
    watchLink,
    watchEvents,
  } = require("../.cache/sdk/firebase/events");
  const auth = client(),
    pw = crypto.randomUUID();
  const account = async () => {
    const email = crypto.randomUUID() + "@example.org";
    const { user } = await createUserWithEmailAndPassword(auth, email, pw);
    await sendEmailVerification(user);
    const codes = await (
      await fetch(
        "http://127.0.0.1:9391/emulator/v1/projects/" + project + "/oobCodes",
      )
    ).json();
    await applyActionCode(
      auth,
      codes.oobCodes.find((x) => x.email === email).oobCode,
    );
    await user.reload();
    await user.getIdToken(true);
    await registerProfile();
    await signOut(auth);
    return email;
  };
  const enter = (email) => signInWithEmailAndPassword(auth, email, pw);
  const open = (key) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(Error("Link não respondeu"));
      }, 8000);
      function end(v) {
        clearTimeout(timer);
        off();
        resolve(v);
      }
      const off = watchLink(key, end, () => end(null));
    });
  try {
    const owner = await account(),
      editor = await account();
    await enter(owner);
    const { id } = await createEvent(demo);
    await changeEvent(id, 1, { op: "grant", email: editor, role: "editor" });
    await changeEvent(id, 2, { op: "share", days: 7 });
    const { key } = await readEvent(id);
    await signOut(auth);
    await enter(editor);
    assert.equal((await listEvents())[0].id, id);
    assert.equal((await readEvent(id)).access, "editor");
    let unsubscribe;
    const updated = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        unsubscribe();
        reject(Error("Sem atualização em tempo real"));
      }, 8000);
      unsubscribe = watchEvents(
        auth.currentUser.uid,
        (items) => {
          const item = items.find((i) => i.id === id);
          if (item?.view().rev === 4) {
            clearTimeout(timer);
            unsubscribe();
            resolve(item.view().data.name);
          }
        },
        () => {
          clearTimeout(timer);
          reject(Error("Falha ao observar eventos"));
        },
      );
    });
    await changeEvent(id, 3, {
      op: "save",
      data: { ...demo, name: "Viagem atualizada" },
    });
    assert.equal(await updated, "Viagem atualizada");
    await assert.rejects(
      changeEvent(id, 3, { op: "save", data: demo }),
      /evento mudou/,
    );
    await signOut(auth);
    assert.equal((await open(key)).data.name, "Viagem atualizada");
    await enter(owner);
    await changeEvent(id, 4, { op: "share", days: 30 });
    const next = (await readEvent(id)).key;
    await signOut(auth);
    assert.equal(await open(key), null);
    assert.equal((await open(next)).data.name, "Viagem atualizada");
    await enter(owner);
    await changeEvent(id, 5, { op: "revoke" });
    await changeEvent(id, 6, { op: "grant", email: editor, role: "remove" });
    await signOut(auth);
    await enter(editor);
    assert.equal((await listEvents()).length, 0);
    await signOut(auth);
    assert.equal(await open(next), null);
    console.log(
      "OK: SDK do app, verificação de e-mail, convite, edição, link anônimo, renovação e remoção",
    );
  } finally {
    await terminate(database());
    await require("firebase/app").deleteApp(auth.app);
  }
};
