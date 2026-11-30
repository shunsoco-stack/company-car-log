/* eslint-disable @typescript-eslint/no-require-imports -- Node のテストで TypeScript ローダーを先に登録するため。 */
require("./register-typescript.js");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { localRecordPlaceholder, recordPath } = require("../src/lib/routes.ts");

test("通常の車両IDはパスにそのまま載せる", () => {
  assert.equal(recordPath("vehicles", "tool-van"), "/vehicles/tool-van");
});

test("local-record は詳細シェルのクエリ経由で開く", () => {
  assert.equal(
    recordPath("vehicles", localRecordPlaceholder),
    "/vehicles/detail?id=local-record",
  );
  assert.equal(
    recordPath("reservations", localRecordPlaceholder),
    "/reservations/detail?id=local-record",
  );
  assert.equal(recordPath("trips", localRecordPlaceholder), "/trips/detail?id=local-record");
});
