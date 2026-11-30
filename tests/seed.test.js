/* eslint-disable @typescript-eslint/no-require-imports -- Node のテストで TypeScript ローダーを先に登録するため。 */
require("./register-typescript.js");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isDateTime } = require("../src/lib/dates.ts");
const {
  findConflict,
  getReservationStatus,
  getUnrecordedReservations,
  validateReservation,
} = require("../src/lib/reservations.ts");
const { createSeed } = require("../src/lib/seed.ts");
const { calculateDistance, validateTrip } = require("../src/lib/trips.ts");
const { validateVehicle } = require("../src/lib/vehicles.ts");

const reference = new Date("2026-12-01T00:59:00Z");
const localClockCases = [
  ["日付変更の直前", "2026-11-30T14:59:00Z", "2026-11-30T23:59", "2026-11-29", "2026-12-01"],
  ["日付変更と同時", "2026-11-30T15:00:00Z", "2026-12-01T00:00", "2026-11-30", "2026-12-02"],
  ["日付変更の直後", "2026-11-30T15:01:00Z", "2026-12-01T00:01", "2026-11-30", "2026-12-02"],
  ["営業中", "2026-12-01T00:59:00Z", "2026-12-01T09:59", "2026-11-30", "2026-12-02"],
  ["営業時間後", "2026-12-01T11:18:00Z", "2026-12-01T20:18", "2026-11-30", "2026-12-02"],
  ["年の切り替わり", "2026-12-31T15:00:00Z", "2027-01-01T00:00", "2026-12-31", "2027-01-02"],
  ["うるう日の翌日", "2028-02-29T15:02:00Z", "2028-03-01T00:02", "2028-02-29", "2028-03-02"],
];

for (const [label, instant, now, yesterday, tomorrow] of localClockCases) {
  test(`${label}のシードは日本時間の当日と翌日に予約を配置する`, () => {
    const data = createSeed(new Date(instant));
    const today = now.slice(0, 10);

    assert.ok(data.reservations.some((reservation) => reservation.start.startsWith(today)));
    const nextDay = data.reservations.find((reservation) => reservation.start.startsWith(tomorrow));
    assert.ok(nextDay);
    assert.equal(getReservationStatus(nextDay, data.trips, now), "upcoming");
  });

  test(`${label}のシードでは前日分の走行未記録を表示できる`, () => {
    const { reservations, trips } = createSeed(new Date(instant));
    const unrecorded = getUnrecordedReservations(reservations, trips, now);

    assert.ok(unrecorded.some((reservation) => reservation.end.startsWith(yesterday)));
    assert.ok(unrecorded.every((reservation) => reservation.end < now));
    assert.ok(trips.every((trip) => trip.returnedAt < now));
  });
}

test("シードはバージョン1で、車両・予約・走行記録それぞれのIDが一意", () => {
  const data = createSeed(reference);

  assert.equal(data.version, 1);
  for (const records of [data.vehicles, data.reservations, data.trips]) {
    assert.ok(records.length > 0);
    assert.equal(new Set(records.map((record) => record.id)).size, records.length);
  }
});

test("同じ現在時刻で初期化し直しても同じ内容になり、以前の編集を引き継がない", () => {
  const edited = createSeed(reference);
  const original = createSeed(reference);
  assert.deepEqual(edited, original);

  edited.vehicles[0].odometer++;
  edited.reservations[0].purpose = "変更済み";
  edited.trips[0].comment = "変更済み";

  assert.deepEqual(createSeed(reference), original);
});

test("稼働・整備中・使用停止の車両があり、すべての車両データが有効", () => {
  const { vehicles } = createSeed(reference);

  assert.deepEqual(
    new Set(vehicles.map((vehicle) => vehicle.status)),
    new Set(["active", "maintenance", "inactive"]),
  );
  for (const vehicle of vehicles) {
    assert.equal(validateVehicle(vehicle), null, vehicle.id);
  }
});

test("すべての予約が既存車両を参照し、有効な期間、予約者、利用目的を持つ", () => {
  const data = createSeed(reference);
  const withoutTrips = { ...data, trips: [] };

  for (const reservation of data.reservations) {
    assert.equal(validateReservation(withoutTrips, reservation), null, reservation.id);
  }
});

test("同一車両の有効予約は重複しない", () => {
  const { reservations } = createSeed(reference);

  for (const reservation of reservations) {
    assert.equal(findConflict(reservations, reservation), undefined, reservation.id);
  }
});

test("走行記録は該当する有効予約と車両・利用者が一致する", () => {
  const { reservations, trips } = createSeed(reference);
  const reservationById = new Map(reservations.map((reservation) => [reservation.id, reservation]));
  assert.equal(new Set(trips.map((trip) => trip.reservationId)).size, trips.length);

  for (const trip of trips) {
    const reservation = reservationById.get(trip.reservationId);
    assert.ok(reservation, trip.id);
    assert.equal(validateTrip(trip, reservation), null, trip.id);
  }
});

test("車両ごとのメーターが時系列で連続し、最後の帰着が現在メーターに反映される", () => {
  const { vehicles, trips } = createSeed(reference);

  for (const vehicle of vehicles) {
    const history = trips
      .filter((trip) => trip.vehicleId === vehicle.id)
      .sort((left, right) => left.returnedAt.localeCompare(right.returnedAt));
    if (history.length === 0) continue;

    for (let index = 1; index < history.length; index++) {
      assert.equal(history[index].departureOdometer, history[index - 1].returnOdometer);
    }
    assert.equal(vehicle.odometer, history.at(-1).returnOdometer);
  }
});

test("営業中のシードには利用中・走行記録済み・取消済み・予約済み・走行未記録がそろう", () => {
  const { reservations, trips } = createSeed(reference);
  const statuses = reservations.map((reservation) =>
    getReservationStatus(reservation, trips, "2026-12-01T09:59"),
  );

  assert.deepEqual(
    new Set(statuses),
    new Set(["cancelled", "recorded", "upcoming", "in-use", "unrecorded"]),
  );
});

test("履歴は複数人・車両・日付に分散し、同じ日に複数の訪問がある", () => {
  const { trips } = createSeed(reference);
  const dates = trips.map((trip) => trip.returnedAt.slice(0, 10));
  const uniqueDates = new Set(dates);

  assert.ok(new Set(trips.map((trip) => trip.person)).size >= 5);
  assert.ok(new Set(trips.map((trip) => trip.vehicleId)).size >= 4);
  assert.ok(uniqueDates.size >= 8);
  assert.ok(uniqueDates.size < dates.length);
});

test("予約ごとに目的と訪問先が設定され、履歴の備考に訪問内容が書かれている", () => {
  const { reservations, trips } = createSeed(reference);

  for (const field of ["purpose", "destination"]) {
    const descriptions = reservations.map((reservation) => reservation[field].trim());
    assert.ok(descriptions.every((description) => description.length >= 4));
    assert.ok(new Set(descriptions).size >= 15);
  }
  const comments = trips.map((trip) => trip.comment.trim());
  assert.ok(comments.every((comment) => comment.length >= 12));
  assert.ok(new Set(comments).size >= 12);
});

test("予約の出発時刻と実際の走行距離に幅がある", () => {
  const { reservations, trips } = createSeed(reference);
  const startMinutes = new Set(reservations.map((reservation) => reservation.start.slice(-2)));
  const distances = trips.map((trip) =>
    calculateDistance(trip.departureOdometer, trip.returnOdometer),
  );

  assert.ok(startMinutes.size >= 10);
  assert.ok(distances.every((distance) => distance > 0));
  assert.ok(new Set(distances).size >= 10);
  assert.ok(Math.min(...distances) < 25);
  assert.ok(Math.max(...distances) > 80);
});

test("予定時刻より早い帰着と遅い帰着が両方あり、帰着日時は有効", () => {
  const { reservations, trips } = createSeed(reference);
  const reservationById = new Map(reservations.map((reservation) => [reservation.id, reservation]));
  const differences = trips.map((trip) => {
    const planned = reservationById.get(trip.reservationId).end;
    assert.ok(isDateTime(trip.returnedAt));
    return Date.parse(trip.returnedAt + "Z") - Date.parse(planned + "Z");
  });

  assert.ok(differences.some((difference) => difference < 0));
  assert.ok(differences.some((difference) => difference > 0));
  assert.ok(new Set(differences).size >= 6);
});

test("履歴には給油なし・給油量のみ・給油量と金額を記録した走行がある", () => {
  const { trips } = createSeed(reference);

  assert.ok(trips.some((trip) => trip.fuelCentiliters === null && trip.fuelYen === null));
  assert.ok(trips.some((trip) => trip.fuelCentiliters > 0 && trip.fuelYen === null));
  assert.ok(trips.some((trip) => trip.fuelCentiliters > 0 && trip.fuelYen > 0));
  assert.ok(trips.some((trip) => trip.fuelCentiliters % 100 > 0));
});

test("履歴に異常の有無が混在し、異常時の備考から経緯を確認できる", () => {
  const { trips } = createSeed(reference);
  const issues = trips.filter((trip) => trip.hasIssue);

  assert.ok(issues.length > 0 && issues.length < trips.length);
  assert.ok(issues.every((trip) => trip.comment.trim().length > 0));
});
