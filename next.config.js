/** @type {import('next').NextConfig} */
module.exports = {
  output: "export",
  env: { APP_VERSION: require("./package.json").version },
  devIndicators: { buildActivity: false },
  images: { unoptimized: true },
  experimental: { cpus: 2 },
};
