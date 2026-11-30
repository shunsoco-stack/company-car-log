/* eslint-disable @typescript-eslint/no-require-imports -- The test entry point loads TypeScript through a CommonJS hook. */
const assert = require("node:assert/strict");
const { test } = require("node:test");

require("./register-typescript.js");

const { buildTripCsv } = require("../src/lib/csv.ts");
const { aggregateTrips } = require("../src/lib/stats.ts");

const range = { start: "2026-11-30", end: "2026-12-01" };
const vehicles = [
  { id: "van", name: "巡回バン" },
  { id: "truck", name: "資材トラック" },
];

function trip(changes = {}) {
  return {
    id: "morning-trip",
    vehicleId: "van",
    person: "巡回担当",
    returnedAt: "2026-12-01T10:00",
    departureOdometer: 1200,
    returnOdometer: 1220,
    fuelCentiliters: null,
    fuelYen: null,
    comment: "",
    hasIssue: false,
    ...changes,
  };
}

test("走行集計は月をまたぐ期間の初日と終日の両方を含む", () => {
  const trips = [
    trip({ returnedAt: "2026-11-29T23:59" }),
    trip({ returnedAt: "2026-11-30T00:00" }),
    trip({ returnedAt: "2026-12-01T23:59" }),
    trip({ returnedAt: "2026-12-02T00:00" }),
  ];
  const [summary] = aggregateTrips(trips, vehicles, range, "vehicle");
  assert.equal(summary.count, 2);
  assert.equal(summary.distance, 40);
});

test("選択した期間に走行がなければ集計は0件になる", () => {
  const trips = [trip({ returnedAt: "2026-12-02T00:01" })];
  assert.deepEqual(aggregateTrips(trips, vehicles, range, "person"), []);
});

test("同じ予約者の給油量と給油金額を別車両にまたがって合計する", () => {
  const trips = [
    trip({ fuelCentiliters: 1325, fuelYen: 2000 }),
    trip({ vehicleId: "truck", fuelCentiliters: 71, fuelYen: null }),
    trip({ vehicleId: "truck", person: "資材担当", fuelCentiliters: 820, fuelYen: 1450 }),
  ];
  const summaries = aggregateTrips(trips, vehicles, range, "person");
  assert.deepEqual(summaries, [
    {
      id: "巡回担当",
      name: "巡回担当",
      count: 2,
      distance: 40,
      fuelCentiliters: 1396,
      fuelYen: 2000,
    },
    {
      id: "資材担当",
      name: "資材担当",
      count: 1,
      distance: 20,
      fuelCentiliters: 820,
      fuelYen: 1450,
    },
  ]);
});

test("車両情報がない走行も集計され、確認済みのメーター逆転は0 kmとして扱う", () => {
  const trips = [trip({ vehicleId: "unknown", returnOdometer: 1180 })];
  const [summary] = aggregateTrips(trips, vehicles, range, "vehicle");
  assert.equal(summary.id, "unknown");
  assert.equal(summary.name, "未登録の車両");
  assert.equal(summary.distance, 0);
  assert.equal(summary.count, 1);
});

test("CSVは登録のない車両でも出力し、0円と未入力の給油値を区別する", () => {
  const trips = [
    trip({ vehicleId: "unknown", fuelCentiliters: 1, fuelYen: 0 }),
    trip({ returnedAt: "2026-11-30T00:00" }),
  ];
  const [, latest, older] = buildTripCsv(trips, vehicles).split("\r\n");
  assert.match(latest, /2026-12-01 10:00,未登録の車両,巡回担当,1200,1220,20,0\.01,0,なし,/);
  assert.match(older, /2026-11-30 00:00,巡回バン,巡回担当,1200,1220,20,,,なし,/);
});
