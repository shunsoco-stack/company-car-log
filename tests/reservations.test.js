/* eslint-disable @typescript-eslint/no-require-imports -- Node のテストで TypeScript ローダーを先に登録するため。 */
const assert = require("node:assert/strict");
const { test } = require("node:test");

require("./register-typescript.js");

const {
  findConflict,
  getReservationStatus,
  getUnrecordedReservations,
  validateReservation,
} = require("../src/lib/reservations.ts");

const vehicle = {
  id: "van",
  name: "巡回バン",
  category: "軽貨物",
  fuel: "ガソリン",
  inspectionDate: "",
  odometer: 1017,
  status: "active",
};

function reservation(changes = {}) {
  return {
    id: "morning",
    vehicleId: vehicle.id,
    purpose: "設備の巡回",
    destination: "",
    person: "設備担当",
    start: "2026-12-01T09:00",
    end: "2026-12-01T10:00",
    status: "active",
    ...changes,
  };
}

function trip(reservation) {
  return {
    id: "morning-trip",
    reservationId: reservation.id,
    vehicleId: reservation.vehicleId,
    person: reservation.person,
    returnedAt: reservation.end,
    departureOdometer: 1000,
    returnOdometer: 1017,
    fuelCentiliters: null,
    fuelYen: null,
    comment: "",
    hasIssue: false,
  };
}

const conflictCases = [
  ["開始・終了が同じ予約", {}, true],
  ["途中から始まる予約", { start: "2026-12-01T09:59", end: "2026-12-01T11:00" }, true],
  ["途中で終わる予約", { start: "2026-12-01T08:00", end: "2026-12-01T09:01" }, true],
  ["既存予約の内側にある予約", { start: "2026-12-01T09:15", end: "2026-12-01T09:45" }, true],
  ["既存予約の全体を含む予約", { start: "2026-12-01T08:30", end: "2026-12-01T10:30" }, true],
  ["終了時刻に接する後続の予約", { start: "2026-12-01T10:00", end: "2026-12-01T11:00" }, false],
  ["開始時刻に接する先行の予約", { start: "2026-12-01T08:00", end: "2026-12-01T09:00" }, false],
  ["別の車両の予約", { vehicleId: "truck" }, false],
  ["取消済みの候補", { status: "cancelled" }, false],
  ["同一IDの予約", { id: "morning" }, false],
];

for (const [description, changes, conflicts] of conflictCases) {
  test(description + (conflicts ? "は重複する" : "は重複しない"), () => {
    const existing = reservation();
    const candidate = reservation({ id: "candidate", ...changes });
    assert.equal(findConflict([existing], candidate), conflicts ? existing : undefined);
  });
}

test("取消済みの既存予約を除外する", () => {
  const cancelled = reservation({ status: "cancelled" });
  const candidate = reservation({ id: "candidate" });
  assert.equal(findConflict([cancelled], candidate), undefined);
});

test("編集中の予約を除外して別の重複予約を検出する", () => {
  const edited = reservation();
  const later = reservation({ id: "later", start: "2026-12-01T10:00", end: "2026-12-01T11:00" });
  const candidate = { ...edited, end: "2026-12-01T10:01" };
  assert.equal(findConflict([edited, later], candidate), later);
});

const statusCases = [
  ["開始の1分前", "2026-12-01T08:59", "upcoming"],
  ["開始時刻ちょうど", "2026-12-01T09:00", "in-use"],
  ["終了の1分前", "2026-12-01T09:59", "in-use"],
  ["終了時刻ちょうど", "2026-12-01T10:00", "in-use"],
  ["終了の1分後", "2026-12-01T10:01", "unrecorded"],
];

for (const [description, now, status] of statusCases) {
  test(description + "の予約状態は " + status, () => {
    assert.equal(getReservationStatus(reservation(), [], now), status);
  });
}

test("帰着を記録した予約の状態は記録済み", () => {
  const recorded = reservation();
  assert.equal(getReservationStatus(recorded, [trip(recorded)], "2026-12-01T10:01"), "recorded");
});

test("終了時刻を過ぎた取消済み予約の状態は取消済み", () => {
  const cancelled = reservation({ status: "cancelled" });
  assert.equal(getReservationStatus(cancelled, [], "2026-12-01T10:01"), "cancelled");
});

test("未記録一覧には終了済みで有効な予約だけが終了時刻順に入る", () => {
  const earlier = reservation({ id: "earlier", end: "2026-12-01T09:30" });
  const later = reservation({ id: "later" });
  const recorded = reservation({ id: "recorded" });
  const cancelled = reservation({ id: "cancelled", status: "cancelled" });
  const boundary = reservation({ id: "boundary", end: "2026-12-01T10:01" });
  const upcoming = reservation({
    id: "upcoming",
    start: "2026-12-01T11:00",
    end: "2026-12-01T12:00",
  });
  const all = [later, cancelled, upcoming, boundary, earlier, recorded];

  assert.deepEqual(getUnrecordedReservations(all, [trip(recorded)], "2026-12-01T10:01"), [
    earlier,
    later,
  ]);
  assert.deepEqual(all, [later, cancelled, upcoming, boundary, earlier, recorded]);
});

test("同じ予約が終了時刻の1分後にだけ未記録一覧へ入る", () => {
  const item = reservation();
  assert.deepEqual(getUnrecordedReservations([item], [], item.end), []);
  assert.deepEqual(getUnrecordedReservations([item], [], "2026-12-01T10:01"), [item]);
});

test("別の予約の帰着記録は対象予約の未記録状態に影響しない", () => {
  const item = reservation();
  const unrelatedTrip = trip(reservation({ id: "unrelated" }));
  assert.deepEqual(getUnrecordedReservations([item], [unrelatedTrip], "2026-12-01T10:01"), [item]);
});

function dataset(changes = {}) {
  return { version: 1, vehicles: [vehicle], reservations: [], trips: [], ...changes };
}

test("稼働中の車両で前の予約と終了・開始時刻が接していても登録できる", () => {
  const data = dataset({ reservations: [reservation()] });
  const candidate = reservation({
    id: "later",
    start: "2026-12-01T10:00",
    end: "2026-12-01T11:00",
  });
  assert.equal(validateReservation(data, candidate), null);
});

test("重複時間帯を予約の検証エラーに表示する", () => {
  const data = dataset({ reservations: [reservation()] });
  const error = validateReservation(data, reservation({ id: "second" }));
  assert.match(error, /2026-12-01 09:00.*2026-12-01 10:00/);
});

test("車両が整備中なら新規予約を拒否する", () => {
  const data = dataset({ vehicles: [{ ...vehicle, status: "maintenance" }] });
  assert.match(validateReservation(data, reservation()), /現在、この車両は予約できません/);
});

test("存在しない車両の予約を拒否する", () => {
  assert.match(validateReservation(dataset(), reservation({ vehicleId: "missing" })), /車両を選択/);
});

test("不正な月日の予約を拒否する", () => {
  assert.match(
    validateReservation(dataset(), reservation({ start: "2026-02-30T09:00" })),
    /日時を入力/,
  );
});

test("終了が開始と同じか開始より前の場合は予約を拒否する", () => {
  for (const end of ["2026-12-01T09:00", "2026-12-01T08:59"]) {
    assert.match(validateReservation(dataset(), reservation({ end })), /出発より後/);
  }
});

test("走行記録がある予約は内容を変えられない", () => {
  const recorded = reservation();
  const data = dataset({ reservations: [recorded], trips: [trip(recorded)] });
  assert.match(validateReservation(data, { ...recorded, purpose: "内容変更" }), /走行記録.*変更/);
});

const invalidReservationFields = [
  ["予約者名が全角空白だけ", { person: "　" }, /予約者/],
  ["利用目的が空", { purpose: "" }, /利用目的/],
  ["未知の予約状態", { status: "unknown" }, /状態/],
  ["空の予約ID", { id: "" }, /ID/],
  ["開始が24時", { start: "2026-12-01T24:00" }, /日時/],
  ["帰着日時が欠落", { end: "" }, /日時/],
];

for (const [description, change, error] of invalidReservationFields) {
  test(description + "の予約を拒否する", () => {
    assert.match(validateReservation(dataset(), reservation(change)), error);
  });
}

test("日をまたぐ予約には翌日の1分の重複も検出する", () => {
  const overnight = reservation({ start: "2026-12-01T23:30", end: "2026-12-02T00:01" });
  const nextDay = reservation({
    id: "next-day",
    start: "2026-12-02T00:00",
    end: "2026-12-02T01:00",
  });
  assert.equal(findConflict([overnight], nextDay), overnight);
});

test("午前0時に終わる予約の直後は空いている", () => {
  const overnight = reservation({ start: "2026-12-01T23:30", end: "2026-12-02T00:00" });
  const nextDay = reservation({
    id: "next-day",
    start: "2026-12-02T00:00",
    end: "2026-12-02T01:00",
  });
  assert.equal(findConflict([overnight], nextDay), undefined);
});

test("予約取り消し後は同じ車両と時間で新しい予約を入れられる", () => {
  const cancelled = reservation({ status: "cancelled" });
  const replacement = reservation({ id: "replacement" });
  assert.equal(validateReservation(dataset({ reservations: [cancelled] }), replacement), null);
});

test("過去の予約を取り消すと走行未記録一覧から外れる", () => {
  const item = reservation();
  const now = "2026-12-01T10:10";
  assert.deepEqual(getUnrecordedReservations([item], [], now), [item]);
  assert.deepEqual(getUnrecordedReservations([{ ...item, status: "cancelled" }], [], now), []);
});

test("走行記録を保存すると予約は記録済みになり走行未記録一覧から外れる", () => {
  const item = reservation();
  const now = "2026-12-01T10:10";
  const trips = [trip(item)];
  assert.equal(getReservationStatus(item, trips, now), "recorded");
  assert.deepEqual(getUnrecordedReservations([item], trips, now), []);
});

test("記録済みの予約は端末時計が出発前になっても記録済みのまま", () => {
  const item = reservation();
  assert.equal(getReservationStatus(item, [trip(item)], "2026-12-01T08:00"), "recorded");
});
