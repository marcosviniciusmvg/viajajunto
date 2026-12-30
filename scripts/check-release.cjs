const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
function checkRelease(root = process.cwd()) {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const pkg = JSON.parse(read("package.json"));
  const html = read("out/index.html");
  const project = JSON.parse(read(".firebaserc")).projects.default;
  assert.equal(project, "split-mvg-2026");
  assert.equal(pkg.name, "viajajunto");
  assert.equal(
    JSON.parse(read("firebase.deploy.json")).firestore.rules,
    "firestore.rules",
  );
  assert.ok(read("firestore.rules").includes("viajaJuntoEvents"));
  assert.match(html, /rel="manifest" href="\/manifest.json"/);
  assert.match(html, /name="theme-color"/);
  assert.match(html, /apple-touch-icon/);
  assert.ok(html.includes("/vj-180.png?v=horizonte1"));
  const symbol =
    "data:image/svg+xml;base64," +
    fs.readFileSync(path.join(root, "src/app/icon.svg")).toString("base64");
  assert.ok(
    html.includes('src="' + symbol + '"'),
    "O carregamento deve incorporar o símbolo atual",
  );
  assert.ok(!html.includes('src="/vj-192.png"'));
  const manifest = JSON.parse(read("out/manifest.json"));
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.name, "Viaja Junto");
  for (const size of [180, 192, 512]) {
    const versioned =
      size === 180
        ? "/vj-180.png?v=horizonte1"
        : manifest.icons.find((i) => i.sizes === size + "x" + size)?.src;
    assert.equal(versioned, "/vj-" + size + ".png?v=horizonte1");
    const asset = versioned.split("?")[0];
    assert.equal(asset, "/vj-" + size + ".png");
    assert.ok(
      fs
        .readFileSync(path.join(root, "out", asset))
        .equals(fs.readFileSync(path.join(root, "public", asset))),
    );
  }
  assert.ok(
    fs
      .readFileSync(path.join(root, "out/favicon.ico"))
      .equals(fs.readFileSync(path.join(root, "public/favicon.ico"))),
  );
  const files = fs
    .readdirSync(path.join(root, "out"), { recursive: true })
    .map((f) => f.replaceAll("\\", "/"));
  const set = new Set(files);
  for (const file of files)
    assert.ok(
      !/(^|\/)(\.env|\.git|node_modules|backups|firebase-admin|service-account)|\.(sqlite|pem|xlsx|zip|log)$/i.test(
        file,
      ),
      "Arquivo indevido: " + file,
    );
  for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g))
    assert.ok(set.has(url.slice(1).split("?")[0]), url);
  const code = Array.from(html.matchAll(/src="(\/_next[^"]+\.js)"/g), (m) =>
    read("out" + m[1]),
  ).join("\n");
  for (const required of [
    project,
    project + ".firebaseapp.com",
    symbol,
    "/viaja-junto.svg?v=horizonte1",
    "Acesse sua conta",
    "Instalar app",
    "beforeinstallprompt",
    pkg.version,
    "viajaJuntoEvents",
    "viajaJuntoLinks",
  ])
    assert.ok(code.includes(required), "Recurso ausente: " + required);
  assert.ok(
    !/demo-viaja-junto|Demonstração • nomes fictícios|mixteams-20644583/.test(
      code,
    ),
    "Projeto ou ambiente indevido",
  );
  assert.ok(read("out/manifest.json") === read("public/manifest.json"));
  console.log(
    "Exportação conferida: Firebase, login, manifesto, ícones e recursos do site.",
  );
}
if (require.main === module) checkRelease();
module.exports = { checkRelease };
