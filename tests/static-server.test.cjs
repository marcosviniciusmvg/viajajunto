const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { createStaticServer } = require("../scripts/serve-static.cjs");

test("static preview serves exported routes and assets, rejects traversal and supports HEAD", async (t) => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "viajajunto-preview-"),
  );
  const root = path.join(directory, "out");
  fs.mkdirSync(path.join(root, "_next"), { recursive: true });
  fs.mkdirSync(path.join(root, "nested"));
  fs.writeFileSync(path.join(root, "index.html"), "<h1>Viaja Junto</h1>");
  fs.writeFileSync(path.join(root, "about.html"), "<h1>About</h1>");
  fs.writeFileSync(path.join(root, "nested", "index.html"), "<h1>Nested</h1>");
  fs.writeFileSync(
    path.join(root, "_next", "app.js"),
    'console.log("preview");',
  );
  fs.writeFileSync(path.join(directory, "secret.txt"), "outside export");
  const server = createStaticServer(root);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const request = (pathname, method = "GET") =>
    new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port: server.address().port,
          path: pathname,
          method,
        },
        (res) => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", (chunk) => {
            body += chunk;
          });
          res.on("end", () =>
            resolve({ status: res.statusCode, headers: res.headers, body }),
          );
        },
      );
      req.on("error", reject);
      req.end();
    });
  const index = await request("/?test=1");
  assert.equal(index.status, 200);
  assert.equal(index.body, "<h1>Viaja Junto</h1>");
  assert.equal(index.headers["cache-control"], "no-store");
  assert.equal((await request("/about")).body, "<h1>About</h1>");
  assert.equal((await request("/nested/")).body, "<h1>Nested</h1>");
  const asset = await request("/_next/app.js");
  assert.equal(asset.status, 200);
  assert.match(asset.headers["content-type"], /javascript/);
  const head = await request("/_next/app.js", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.body, "");
  assert.equal(
    Number(head.headers["content-length"]),
    Buffer.byteLength(asset.body),
  );
  assert.equal((await request("/_next/missing.js")).status, 404);
  assert.equal((await request("/%2e%2e/secret.txt")).status, 403);
  assert.equal((await request("/%00")).status, 400);
  assert.equal((await request("/%", "GET")).status, 400);
  assert.equal((await request("/", "POST")).status, 405);
});
