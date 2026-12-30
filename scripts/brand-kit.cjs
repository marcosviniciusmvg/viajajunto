const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const files = [
  "marca/guia.md",
  "marca/icon.svg",
  ...[
    "viaja-junto.svg",
    "viaja-junto.png",
    "viaja-junto-marinho.svg",
    "viaja-junto-marinho.png",
    "icone.png",
    "favicon.ico",
    "vj-180.png",
    "vj-192.png",
    "vj-512.png",
  ].map((f) => "public/" + f),
];
const target = "marca/kit-viaja-junto.zip";
for (const file of files) fs.accessSync(path.join(root, file));
if (process.platform === "win32")
  execFileSync("tar.exe", ["-a", "-cf", target, ...files], { cwd: root });
else execFileSync("zip", ["-q", target, ...files], { cwd: root });
