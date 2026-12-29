const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const cache = path.resolve(".cache");
const java = path.join(cache, "firebase-testing-jdk");
if (fs.existsSync(java)) {
  const jdk = fs.readdirSync(java).find((name) => name.startsWith("jdk-"));
  if (jdk)
    process.env.PATH =
      path.join(java, jdk, "bin") + path.delimiter + process.env.PATH;
}
const cli = path.join(
  cache,
  "firebase-testing/node_modules/firebase-tools/lib/bin/firebase.js",
);
if (!fs.existsSync(cli))
  throw Error(
    "Instale a CLI com npm install --prefix .cache/firebase-testing firebase-tools@14.27.0",
  );
const result = spawnSync(
  process.execPath,
  [
    cli,
    "emulators:exec",
    "--config",
    "firebase.deploy.json",
    "--only",
    "auth,firestore",
    "--project",
    "demo-viaja-junto-deploy",
    "node scripts/test-firestore.cjs",
  ],
  { stdio: "inherit" },
);
process.exitCode = result.status ?? 1;
