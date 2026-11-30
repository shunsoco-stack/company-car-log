/* eslint-disable @typescript-eslint/no-require-imports -- node --test tests/ resolves this CommonJS entry point. */
const { readdirSync } = require("node:fs");

for (const filename of readdirSync(__dirname)
  .filter((name) => name.endsWith(".test.js"))
  .sort()) {
  require(`./${filename}`);
}
