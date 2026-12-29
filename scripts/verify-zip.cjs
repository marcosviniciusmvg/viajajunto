const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
function readZipEntries(filename) {
  const data = fs.readFileSync(filename);
  const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, "Valid ZIP end record");
  const count = data.readUInt16LE(end + 10);
  let offset = data.readUInt32LE(end + 16);
  const entries = new Map();
  for (let index = 0; index < count; index++) {
    assert.equal(data.readUInt32LE(offset), 0x02014b50);
    const method = data.readUInt16LE(offset + 10);
    const size = data.readUInt32LE(offset + 20);
    const nameLength = data.readUInt16LE(offset + 28);
    const extraLength = data.readUInt16LE(offset + 30);
    const commentLength = data.readUInt16LE(offset + 32);
    const name = data
      .subarray(offset + 46, offset + 46 + nameLength)
      .toString("utf8");
    const local = data.readUInt32LE(offset + 42);
    const start =
      local +
      30 +
      data.readUInt16LE(local + 26) +
      data.readUInt16LE(local + 28);
    const compressed = data.subarray(start, start + size);
    const content = method === 8 ? zlib.inflateRawSync(compressed) : compressed;
    assert.ok(method === 0 || method === 8);
    assert.ok(!name.includes("\\"), name);
    if (!name.endsWith("/")) {
      assert.ok(!entries.has(name), name);
      entries.set(name, content);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function verifyZip(filename, exportPath) {
  const entries = readZipEntries(filename);
  const files = fs
    .readdirSync(exportPath, { recursive: true })
    .filter((n) => fs.statSync(path.join(exportPath, n)).isFile());
  assert.equal(entries.size, files.length);
  for (const name of files) {
    const key = name.split(path.sep).join("/");
    assert.ok(
      entries.get(key)?.equals(fs.readFileSync(path.join(exportPath, name))),
      key,
    );
  }
  console.log("Arquivos conferidos no ZIP: " + files.length);
}
module.exports = { verifyZip, readZipEntries };
