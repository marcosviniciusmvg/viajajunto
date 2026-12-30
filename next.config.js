/** @type {import('next').NextConfig} */
module.exports = {
  output: "export",
  env: {
    APP_VERSION: require("./package.json").version,
    APP_SYMBOL:
      "data:image/svg+xml;base64," +
      require("node:fs")
        .readFileSync(require("node:path").join(__dirname, "src/app/icon.svg"))
        .toString("base64"),
  },
  devIndicators: { buildActivity: false },
  images: { unoptimized: true },
  experimental: { cpus: 2 },
};
