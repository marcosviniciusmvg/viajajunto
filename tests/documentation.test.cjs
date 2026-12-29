const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");
test("Manual cobre as opções de publicação e o kit de identidade", () => {
  const doc = read("docs/padrao-projetos.md");
  for (const command of [
    "--deploy-check",
    "--deploy",
    "--release",
    "--verify-backup",
    "--restore-backup",
    "--check",
    "--emulators",
  ]) {
    assert.ok(doc.includes(command));
    assert.ok(read("run.sh").includes(command));
  }
  for (const name of [
    "LoginScreen",
    "EntryFields",
    "QuotaFields",
    "Navigation",
    "InstallApp",
  ])
    assert.ok(fs.existsSync("src/components/" + name + ".tsx"));
  for (const p of [
    "public/vj-180.png",
    "public/vj-192.png",
    "public/vj-512.png",
    "marca/guia.md",
  ])
    assert.ok(fs.existsSync(p));
  assert.ok(read("README.md").includes("docs/padrao-projetos.md"));
  assert.ok(read("scripts/package-static.cjs").includes("checkRelease("));
});
