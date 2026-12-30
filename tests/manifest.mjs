import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("Instalação usa a raiz sem chave de convite e ícones PNG nas dimensões declaradas", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  assert.equal(manifest.theme_color, "#081b35");
  assert.equal(manifest.background_color, "#081b35");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  for (const size of [180, 192, 512]) {
    const src =
      size === 180
        ? "/vj-180.png"
        : manifest.icons.find((i) => i.sizes === size + "x" + size).src;
    if (size !== 180) assert.equal(src, "/vj-" + size + ".png?v=horizonte1");
    const png = readFileSync("public" + src.split("?")[0]);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});
