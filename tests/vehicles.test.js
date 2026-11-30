/* eslint-disable @typescript-eslint/no-require-imports -- The test entry point loads TypeScript through a CommonJS hook. */
const assert = require("node:assert/strict");
const { test } = require("node:test");

require("./register-typescript.js");

const {
  filterVehicles,
  isIdentifier,
  resolveVehicleOdometer,
  validateVehicle,
} = require("../src/lib/vehicles.ts");

const van = {
  id: "van",
  name: "北町バン ABC",
  category: "軽貨物",
  fuel: "ガソリン",
  inspectionDate: "",
  odometer: 1200,
  status: "active",
};
const wagon = {
  ...van,
  id: "wagon",
  name: "西倉庫ワゴン",
  category: "普通車",
  fuel: "軽油",
  status: "maintenance",
};
const truck = { ...wagon, id: "truck", name: "南営業所トラック", status: "inactive" };
const vehicles = Object.freeze([van, wagon, truck]);

const filterCases = [
  ["空の条件では全車両を返す", "", "", vehicles],
  ["状態だけで稼働中の車両に絞り込む", "active", "", [van]],
  ["整備中の車両を選べる", "maintenance", "", [wagon]],
  ["使用停止の車両を選べる", "inactive", "", [truck]],
  ["未知の状態で例外を出さず0件にする", "unknown", "", []],
  ["空白だけの検索語を無視する", "active", "　 ", [van]],
  ["車両名の一部で絞り込む", "", "西倉庫", [wagon]],
  ["大文字小文字と全角の違いを無視して検索する", "", " ａｂＣ ", [van]],
  ["区分でも検索できる", "", "普通車", [wagon, truck]],
  ["燃料でも検索できる", "", "軽油", [wagon, truck]],
  ["状態と検索語の両方を満たす車両だけを返す", "inactive", "軽油", [truck]],
  ["検索語がどの車両にも一致しない場合は0件になる", "", "該当なし", []],
  ["状態の条件に一致しない場合は0件になる", "maintenance", "北町", []],
];

for (const [description, status, query, expected] of filterCases) {
  test(description, () => {
    assert.deepEqual(filterVehicles(vehicles, status, query), expected);
  });
}

test("車両0件のデータでも検索できる", () => {
  assert.deepEqual(filterVehicles([], "active", "北町"), []);
});

const invalidVehicleCases = [
  ["空白だけの呼び名", { name: "　" }, /呼び名/],
  ["空の車両区分", { category: "" }, /区分/],
  ["空白だけの燃料", { fuel: " " }, /燃料/],
  ["不正な車検日", { inspectionDate: "2027-04-31" }, /車検日/],
  ["配列型のメーター", { odometer: [10] }, /メーター/],
  ["未知の状態", { status: "unknown" }, /状態/],
  ["Objectの継承プロパティ名を持つ状態", { status: "constructor" }, /状態/],
];

for (const [description, changes, error] of invalidVehicleCases) {
  test(description + "を持つ車両を拒否する", () => {
    assert.match(validateVehicle({ ...van, ...changes }), error);
  });
}

test("車検日が空でメーターが0の車両を受け付ける", () => {
  assert.equal(validateVehicle({ ...van, odometer: 0 }), null);
});

test("IDの長さの上限は128文字で、先頭に記号は使えない", () => {
  assert.equal(isIdentifier("x".repeat(128)), true);
  assert.equal(isIdentifier("x".repeat(129)), false);
  assert.equal(isIdentifier("-van"), false);
});

test("車両の編集を開いた後に走行記録で更新されたメーター値を保持する", () => {
  assert.equal(resolveVehicleOdometer("1200", 1200, 1260), 1260);
});

test("車両の編集でメーターを入力し直したときは明示した値を保存する", () => {
  assert.equal(resolveVehicleOdometer("1300", 1200, 1260), 1300);
});

test("新規車両の初期メーターに0を指定できる", () => {
  assert.equal(resolveVehicleOdometer("0"), 0);
});

test("メーターの空欄や指数表記を0や別の有効値に変換しない", () => {
  assert.ok(Number.isNaN(resolveVehicleOdometer("", 1200, 1260)));
  assert.ok(Number.isNaN(resolveVehicleOdometer("1e3", 1200, 1260)));
});
