/* eslint-disable @typescript-eslint/no-require-imports -- The test entry point loads TypeScript through a CommonJS hook. */
const assert = require("node:assert/strict");
const { test } = require("node:test");

require("./register-typescript.js");

const {
  calculateDistance,
  formatFuelLiters,
  odometerWarnings,
  parseFuelLiters,
  previousReturnOdometer,
  recordTrip,
  validateTrip,
} = require("../src/lib/trips.ts");

const vehicle = {
  id: "van",
  name: "巡回バン",
  category: "軽貨物",
  fuel: "ガソリン",
  inspectionDate: "",
  odometer: 1200,
  status: "active",
};
const reservation = {
  id: "morning",
  vehicleId: vehicle.id,
  person: "巡回担当",
  purpose: "倉庫の点検",
  destination: "",
  start: "2026-12-01T09:00",
  end: "2026-12-01T10:00",
  status: "active",
};

function trip(changes = {}) {
  return {
    id: "morning-trip",
    reservationId: reservation.id,
    vehicleId: vehicle.id,
    person: reservation.person,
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

function dataset(changes = {}) {
  return { version: 1, vehicles: [vehicle], reservations: [reservation], trips: [], ...changes };
}

const invalidTripCases = [
  ["パスを含む走行記録ID", { id: "../morning" }, /ID/],
  ["予約の車両と異なる車両", { vehicleId: "truck" }, /予約/],
  ["予約と異なる担当者", { person: "別の担当者" }, /予約/],
  ["予約と異なるID", { reservationId: "afternoon" }, /予約/],
  ["存在しない日付", { returnedAt: "2026-12-32T10:00" }, /帰着日時/],
  ["小数の出発メーター", { departureOdometer: 1200.5 }, /メーター/],
  ["無限大の帰着メーター", { returnOdometer: Infinity }, /メーター/],
  ["安全な整数を超える帰着メーター", { returnOdometer: 2 ** 53 }, /メーター/],
  ["負の給油量", { fuelCentiliters: -1 }, /給油量/],
  ["小数のセンチリットル", { fuelCentiliters: 0.5 }, /給油量/],
  ["小数の給油金額", { fuelCentiliters: 100, fuelYen: 1.5 }, /給油金額/],
  ["負の給油金額", { fuelCentiliters: 100, fuelYen: -1 }, /給油金額/],
];

for (const [description, changes, error] of invalidTripCases) {
  test(description + "の走行記録を拒否する", () => {
    assert.match(validateTrip(trip(changes), reservation), error);
  });
}

test("出発と同じ時刻に帰着する距離0の走行記録を受け付ける", () => {
  assert.equal(
    validateTrip(
      trip({ returnedAt: reservation.start, departureOdometer: 0, returnOdometer: 0 }),
      reservation,
    ),
    null,
  );
});

test("給油量0.01 Lと給油金額0円を受け付ける", () => {
  assert.equal(validateTrip(trip({ fuelCentiliters: 1, fuelYen: 0 }), reservation), null);
});

const fuelCases = [
  ["整数", "4", 400],
  ["小数第1位", "1.2", 120],
  ["小数第2位", "10.01", 1001],
  ["小数点から始まる表記", ".01", 1],
  ["前後に空白のある給油量", " 12.34 ", 1234],
  ["空文字", "", null],
  ["小数第3位", "1.001", null],
  ["指数表記", "1e2", null],
  ["負数", "-1", null],
  ["全角数字", "１.２", null],
  ["安全な整数を超える量", "90071992547409.92", null],
];

for (const [description, input, expected] of fuelCases) {
  test(description + "をセンチリットルに変換する結果を確認する", () => {
    assert.equal(parseFuelLiters(input), expected);
  });
}

test("センチリットルを小数第2位までのリットル表記にする", () => {
  assert.equal(formatFuelLiters(1), "0.01");
  assert.equal(formatFuelLiters(1290), "12.90");
  assert.equal(formatFuelLiters(12300), "123.00");
});

test("正の距離とメーター訂正による逆転の距離を計算する", () => {
  assert.equal(calculateDistance(1200, 1220), 20);
  assert.equal(calculateDistance(1220, 1200), 0);
});

const previous = trip({
  id: "earlier",
  returnedAt: "2026-12-01T08:00",
  returnOdometer: 1250,
});
const recent = trip({
  id: "afternoon-trip",
  reservationId: "afternoon",
  returnedAt: "2026-12-01T15:00",
  departureOdometer: 1220,
  returnOdometer: 1270,
});

test("前回帰着メーターは配列順に依存せず車両と帰着日時で選ぶ", () => {
  const history = [
    recent,
    trip({ id: "closest", returnedAt: "2026-12-01T09:00", returnOdometer: 1190 }),
    trip({ id: "other", vehicleId: "truck", returnedAt: "2026-12-01T09:30" }),
    previous,
  ];
  assert.equal(previousReturnOdometer(history, vehicle.id, "2026-12-01T09:59"), 1190);
});

test("帰着時刻が一致する記録は前回帰着の候補に含める", () => {
  const entry = trip();
  assert.equal(previousReturnOdometer([entry], vehicle.id, entry.returnedAt), 1220);
});

test("帰着時刻より後の記録だけなら前回帰着メーターは空になる", () => {
  assert.equal(previousReturnOdometer([trip()], vehicle.id, "2026-12-01T09:59"), null);
});

test("最初の記録の出発メーターが車両の現在値より小さい場合に警告する", () => {
  assert.match(
    odometerWarnings(trip({ departureOdometer: 1199 }), vehicle, []).join(" "),
    /1200 km/,
  );
});

test("以前の帰着からメーターが逆戻りすると前回のメーター値を警告する", () => {
  assert.match(odometerWarnings(trip(), vehicle, [previous]).join(" "), /1250 km/);
});

test("帰着メーターが前回より大きくても出発メーターが前回より小さければ警告する", () => {
  assert.match(
    odometerWarnings(trip({ returnOdometer: 1280 }), vehicle, [previous]).join(" "),
    /出発.*1250 km/,
  );
});

test("過去の帰着メーターが次の走行出発メーターを上回ると警告する", () => {
  assert.match(
    odometerWarnings(trip({ returnOdometer: 1221 }), vehicle, [recent]).join(" "),
    /1220 km/,
  );
});

test("帰着が未来の走行を拒否し、元のデータを更新しない", () => {
  const data = dataset();
  assert.match(recordTrip(data, trip(), false, "2026-12-01T09:59").error, /現在/);
  assert.deepEqual(data.trips, []);
  assert.equal(data.vehicles[0].odometer, 1200);
});

test("現在と同じ分の帰着を記録し、対象車両だけを更新する", () => {
  const other = { ...vehicle, id: "truck" };
  const data = dataset({ vehicles: [vehicle, other] });
  const entry = trip({ fuelCentiliters: 412, fuelYen: 700 });
  const result = recordTrip(data, entry, false, entry.returnedAt);

  assert.deepEqual(result.data.trips, [entry]);
  assert.equal(result.data.vehicles[0].odometer, 1220);
  assert.equal(result.data.vehicles[1], other);
  assert.equal(data.vehicles[0].odometer, 1200);
  assert.deepEqual(data.trips, []);
});

test("後から過去の走行を入力しても車両の現在メーターを巻き戻さない", () => {
  const data = dataset({ vehicles: [{ ...vehicle, odometer: 1270 }], trips: [recent] });
  const entry = trip();
  const result = recordTrip(data, entry);

  assert.deepEqual(result.data.trips, [recent, entry]);
  assert.equal(result.data.vehicles[0].odometer, 1270);
});

test("メーターの逆転は確認が必要で、確認後は訂正として保存できる", () => {
  const data = dataset();
  const entry = trip({ returnOdometer: 1199 });
  const pending = recordTrip(data, entry);

  assert.match(pending.error, /確認/);
  assert.ok(pending.warnings.length >= 1);
  assert.deepEqual(data.trips, []);
  assert.deepEqual(recordTrip(data, entry, true).data.trips, [entry]);
});

test("送信を繰り返しても同じ予約の走行記録は1件まで", () => {
  const first = recordTrip(dataset(), trip()).data;
  assert.match(recordTrip(first, trip({ id: "another-id" })).error, /すでに/);
  assert.equal(first.trips.length, 1);
});

test("別予約でも使用済みの走行記録IDでは保存できない", () => {
  const earlier = trip({ reservationId: "earlier", returnedAt: "2026-12-01T08:00" });
  const data = dataset({ trips: [earlier] });
  assert.match(recordTrip(data, trip()).error, /すでに|重複/);
  assert.deepEqual(data.trips, [earlier]);
});

test("存在しない車両の走行を記録できない", () => {
  assert.match(recordTrip(dataset(), trip({ vehicleId: "missing" })).error, /見つかりません/);
});

test("存在しない予約の走行を記録できない", () => {
  assert.match(recordTrip(dataset(), trip({ reservationId: "missing" })).error, /見つかりません/);
});

test("取り消した予約の走行を記録できない", () => {
  const data = dataset({ reservations: [{ ...reservation, status: "cancelled" }] });
  assert.match(recordTrip(data, trip()).error, /予約/);
});
