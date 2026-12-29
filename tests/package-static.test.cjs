const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { readZipEntries, verifyZip } = require("../scripts/verify-zip.cjs");
const { createReleaseZip } = require("../scripts/package-static.cjs");

test("ZIP contains only the static export, with version and generation date in its name", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "viajajunto-zip-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "out", "_next"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ name: "viajajunto", version: "1.2.3" }),
  );
  fs.writeFileSync(path.join(root, ".env.local"), "private");
  fs.writeFileSync(path.join(root, "out", "index.html"), "<h1>Test</h1>");
  fs.writeFileSync(
    path.join(root, "out", "_next", "app.js"),
    'console.log("test");',
  );
  fs.writeFileSync(
    path.join(root, "out", ".htaccess"),
    "DirectoryIndex index.html",
  );
  const generatedAt = new Date("2026-10-03T18:30:00Z");
  const archive = createReleaseZip({ projectRoot: root, generatedAt });
  assert.match(
    path.basename(archive),
    /^viajajunto-v1\.2\.3-2026-10-03_\d{6}\.zip$/,
  );
  const entries = new Map(
    [...readZipEntries(archive)].map(([k, b]) => [k, b.toString("utf8")]),
  );
  assert.equal(entries.get("index.html"), "<h1>Test</h1>");
  assert.equal(entries.get("_next/app.js"), 'console.log("test");');
  assert.equal(entries.get(".htaccess"), "DirectoryIndex index.html");
  assert.equal(entries.has(".env.local"), false);
  fs.writeFileSync(path.join(root, "out", "index.html"), "different");
  assert.throws(() => verifyZip(archive, path.join(root, "out")), /index.html/);
  assert.equal(entries.has("package.json"), false);
  assert.ok([...entries.keys()].every((name) => !name.startsWith("out/")));
  assert.throws(
    () => createReleaseZip({ projectRoot: root, generatedAt }),
    /já existe/,
  );
});

test("does not create a ZIP before a successful static export exists", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "viajajunto-no-export-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(
    () => createReleaseZip({ projectRoot: root }),
    /compile o projeto/,
  );
  assert.equal(fs.existsSync(path.join(root, "releases")), false);
});
