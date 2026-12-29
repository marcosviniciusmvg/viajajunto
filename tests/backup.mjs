import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import data from "../scripts/firestore-data.cjs";
import rules from "../scripts/deploy-rules.cjs";

test("backup e simulação não gravam alterações nem aceitam outro projeto", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "viajajunto-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const id = "demo-viaja-junto-deploy";
  const database = "projects/" + id + "/databases/(default)/documents";
  const readTime = new Date().toISOString();
  const original = {
    version: 1,
    database,
    readTime,
    count: 1,
    documents: [
      {
        name: database + "/viajaJuntoEvents/test",
        fields: { rev: { integerValue: "1" } },
        updateTime: readTime,
      },
    ],
  };
  const { folder } = await data.backup({ id, scan: async () => original }, dir);
  assert.throws(() => data.verify(folder, "outro"));
  await data.restore(
    {
      id,
      scan: async () => ({ ...original, count: 0, documents: [] }),
      commit: () => assert.fail("Escrita em simulação"),
    },
    folder,
    false,
    dir,
  );
  writeFileSync(join(folder, "documents.json"), "{}");
  assert.throws(() => data.verify(folder, id));
});
test("simulação das regras não publica nada", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "viajajunto-rules-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  await rules.deploy(
    {
      active: async () => ({
        name: rules.release,
        rulesetName: "projects/" + rules.project + "/rulesets/first",
      }),
      files: async () => [{ name: "firestore.rules", content: "anterior" }],
      publish: () => assert.fail("Publicação em simulação"),
    },
    "nova",
    dir,
    "--deploy-check",
    () => {},
  );
});
