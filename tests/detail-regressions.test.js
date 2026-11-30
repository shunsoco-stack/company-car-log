/* eslint-disable @typescript-eslint/no-require-imports -- The test entry point loads TypeScript through a CommonJS hook. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

require("./register-typescript.js");

const { recordLocation, recordPath, staticRecordParams } = require("../src/lib/routes.ts");

test("保存先を変えていない端末独自の車両IDを詳細URLから取り出す", () => {
  assert.deepEqual(recordLocation("/vehicles/office-car_42/"), {
    kind: "vehicles",
    id: "office-car_42",
  });
});

test("不正なパーセントエンコードを含む詳細URLでも例外にしない", () => {
  assert.equal(recordLocation("/reservations/%E0%A4%A"), null);
});

test("サブディレクトリの付いたURLを詳細扱いしない", () => {
  assert.equal(recordLocation("/vehicles/office-car_42/extra"), null);
});

test("静的詳細ページのプレースホルダーIDは記録リンクではクエリになる", () => {
  const [{ id }] = staticRecordParams();
  const url = new URL(recordPath("reservations", id, { record: "1" }), "http://localhost");
  assert.equal(url.pathname, "/reservations/detail");
  assert.equal(url.searchParams.get("id"), id);
  assert.equal(url.searchParams.get("record"), "1");
});

test("予約作成と同じIDを持つ保存済みの予約は詳細シェルで開く", () => {
  assert.equal(recordPath("reservations", "new"), "/reservations/detail?id=new");
});

test("詳細シェルと同じIDを持つ保存済みの走行記録をクエリで区別する", () => {
  assert.equal(recordPath("trips", "detail"), "/trips/detail?id=detail");
});

function source(path) {
  return readFileSync(join(__dirname, "../src", path), "utf8");
}

test("ルートレイアウトが共通CSSを読み込み、画面共通のスタイルが連結される", () => {
  assert.match(source("app/layout.tsx"), /import\s+["']\.\/globals\.css["']/);
  assert.match(source("app/globals.css"), /@import\s+["']\.\/shell\.css["']/);
  assert.match(source("app/shell.css"), /\.button-primary\b/);
  assert.match(source("app/shell.css"), /\.table-scroll\b/);
});
