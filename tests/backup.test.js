/* eslint-disable @typescript-eslint/no-require-imports -- Node のテストで TypeScript ローダーを先に登録するため。 */
const assert = require("node:assert/strict");
const { test } = require("node:test");

require("./register-typescript.js");

const {
  loadData,
  parseBackup: parseBackupAt,
  saveData,
  STORAGE_KEY,
  stringifyBackup,
} = require("../src/lib/storage.ts");
const { createSeed } = require("../src/lib/seed.ts");

function parseBackup(contents) {
  return parseBackupAt(contents, new Date("2026-12-02T00:00:00Z"));
}

function validBackup() {
  return {
    version: 1,
    vehicles: [
      {
        id: "van",
        name: "巡回バン",
        category: "軽貨物",
        fuel: "ガソリン",
        inspectionDate: "2027-03-10",
        odometer: 1025,
        status: "active",
      },
    ],
    reservations: [
      {
        id: "morning",
        vehicleId: "van",
        purpose: "設備の巡回",
        destination: "",
        person: "巡回担当",
        start: "2026-12-01T09:00",
        end: "2026-12-01T10:00",
        status: "active",
      },
    ],
    trips: [
      {
        id: "morning-trip",
        reservationId: "morning",
        vehicleId: "van",
        person: "巡回担当",
        returnedAt: "2026-12-01T09:55",
        departureOdometer: 1000,
        returnOdometer: 1025,
        fuelCentiliters: 1234,
        fuelYen: 2083,
        comment: "異常なし。\n鍵を管理棚へ戻した。",
        hasIssue: false,
      },
    ],
  };
}

function nextReservation(data, changes = {}) {
  return {
    ...data.reservations[0],
    id: "midday",
    start: "2026-12-01T10:00",
    end: "2026-12-01T11:00",
    ...changes,
  };
}

function memoryStorage(initial = null) {
  const values = new Map(initial === null ? [] : [[STORAGE_KEY, initial]]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("日本語と改行を含むデータをJSONに書き出し、同じ値に復元できる", () => {
  const data = validBackup();
  const contents = stringifyBackup(data);
  assert.match(contents, /巡回バン/);
  assert.deepEqual(parseBackup(contents), data);
});

test("UTF-8 BOMと両端の空白があるJSONを復元できる", () => {
  const data = validBackup();
  assert.deepEqual(parseBackup("\uFEFF \r\n" + stringifyBackup(data) + "\r\n"), data);
});

test("空のバージョン1データを復元できる", () => {
  const data = { version: 1, vehicles: [], reservations: [], trips: [] };
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("非稼働車にも走行記録とその予約を復元できる", () => {
  const data = validBackup();
  data.vehicles[0].status = "inactive";
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("確認済みのオドメーター逆転を保持する", () => {
  const data = validBackup();
  data.trips[0].returnOdometer = 995;
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("前の予約の終了時刻と接する予約を入力順のまま復元する", () => {
  const data = validBackup();
  data.reservations.unshift(nextReservation(data));
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("取り消された予約は時間帯が重複しても復元できる", () => {
  const data = validBackup();
  data.reservations.push(nextReservation(data, { start: "2026-12-01T09:30", status: "cancelled" }));
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("別車両の予約は同じ時間帯でも復元できる", () => {
  const data = validBackup();
  data.vehicles.push({ ...data.vehicles[0], id: "truck" });
  data.reservations.push(
    nextReservation(data, { vehicleId: "truck", start: data.reservations[0].start }),
  );
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("給油量と給油金額の両方がない走行を復元できる", () => {
  const data = validBackup();
  Object.assign(data.trips[0], { fuelCentiliters: null, fuelYen: null });
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("給油量だけが記録された走行を復元できる", () => {
  const data = validBackup();
  data.trips[0].fuelYen = null;
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

test("途中で切れたJSONを拒否する", () => {
  assert.throws(() => parseBackup('{"version":1,'), /JSON/);
});

test("JSONとして有効でもルートが配列なら拒否する", () => {
  assert.throws(() => parseBackup("[]"), /形式/);
});

const rejectedBackups = [
  ["未対応のバージョン", (data) => Object.assign(data, { version: 2 }), /形式/],
  ["文字列型のバージョン", (data) => Object.assign(data, { version: "1" }), /形式/],
  ["車両配列の欠落", (data) => delete data.vehicles, /車両/],
  ["配列ではない予約データ", (data) => Object.assign(data, { reservations: {} }), /予約/],
  ["nullの走行データ", (data) => Object.assign(data, { trips: null }), /走行記録/],
  ["空白だけの車両名", (data) => Object.assign(data.vehicles[0], { name: " " }), /車両/],
  [
    "存在しない車検日",
    (data) => Object.assign(data.vehicles[0], { inspectionDate: "2026-02-29" }),
    /車検日/,
  ],
  ["未知の車両状態", (data) => Object.assign(data.vehicles[0], { status: "unknown" }), /車両/],
  [
    "安全な整数範囲を超える車両メーター",
    (data) => Object.assign(data.vehicles[0], { odometer: 2 ** 53 }),
    /メーター/,
  ],
  [
    "不正な文字がある予約ID",
    (data) => Object.assign(data.reservations[0], { id: "../morning" }),
    /予約/,
  ],
  [
    "実在しない予約出発日時",
    (data) => Object.assign(data.reservations[0], { start: "2026-12-01T08:60" }),
    /予約/,
  ],
  [
    "開始と終了が同時刻の予約",
    (data) => Object.assign(data.reservations[0], { end: data.reservations[0].start }),
    /予約/,
  ],
  ["重複する車両ID", (data) => data.vehicles.push({ ...data.vehicles[0] }), /車両ID.*重複/],
  ["重複する予約ID", (data) => data.reservations.push({ ...data.reservations[0] }), /予約ID.*重複/],
  [
    "未知の車両を参照する予約",
    (data) => Object.assign(data.reservations[0], { vehicleId: "missing" }),
    /存在しない車両/,
  ],
  [
    "1分重複する同一車両の予約",
    (data) => data.reservations.unshift(nextReservation(data, { start: "2026-12-01T09:59" })),
    /時間帯.*重複/,
  ],
  ["重複する走行ID", (data) => data.trips.push({ ...data.trips[0] }), /走行記録ID.*重複/],
  [
    "同じ予約への複数の走行記録",
    (data) => data.trips.push({ ...data.trips[0], id: "second-trip" }),
    /同じ予約.*重複/,
  ],
  [
    "未知の予約を参照する走行記録",
    (data) => Object.assign(data.trips[0], { reservationId: "missing" }),
    /存在しない予約/,
  ],
  [
    "取消済みの予約を参照する走行記録",
    (data) => Object.assign(data.reservations[0], { status: "cancelled" }),
    /走行記録/,
  ],
  [
    "予約とは異なる車両の走行記録",
    (data) => {
      data.vehicles.push({ ...data.vehicles[0], id: "truck" });
      data.trips[0].vehicleId = "truck";
    },
    /走行記録/,
  ],
  [
    "予約者と記録者が一致しない走行記録",
    (data) => Object.assign(data.trips[0], { person: "別担当" }),
    /走行記録/,
  ],
  [
    "予約の出発より前の帰着",
    (data) => Object.assign(data.trips[0], { returnedAt: "2026-12-01T08:59" }),
    /帰着日時/,
  ],
  ["負の走行メーター", (data) => Object.assign(data.trips[0], { returnOdometer: -1 }), /メーター/],
  ["文字列型の異常有無", (data) => Object.assign(data.trips[0], { hasIssue: "false" }), /走行記録/],
  ["給油量0の走行記録", (data) => Object.assign(data.trips[0], { fuelCentiliters: 0 }), /給油量/],
  [
    "給油量なしで給油金額だけある走行記録",
    (data) => Object.assign(data.trips[0], { fuelCentiliters: null }),
    /給油金額/,
  ],
];

for (const [description, corrupt, pattern] of rejectedBackups) {
  test(description + "を拒否する", () => {
    const data = validBackup();
    corrupt(data);
    assert.throws(() => parseBackup(JSON.stringify(data)), pattern);
  });
}

test("初回は指定時刻のデモを保存し、後日の読み込みでも保存済みデータを返す", () => {
  const storage = memoryStorage();
  const firstVisit = new Date("2026-12-01T14:59:00Z");
  const nextVisit = new Date("2026-12-05T15:01:00Z");
  const data = createSeed(firstVisit);
  const expected = { data, notice: null, readOnly: false, serialized: JSON.stringify(data) };

  assert.deepEqual(loadData(storage, firstVisit), expected);
  assert.deepEqual(parseBackup(storage.getItem(STORAGE_KEY)), expected.data);
  assert.deepEqual(loadData(storage, nextVisit), expected);
});

test("saveDataの結果を後から読み込める", () => {
  const storage = memoryStorage();
  const data = validBackup();

  saveData(storage, data);
  assert.deepEqual(loadData(storage, new Date("2026-12-02T01:00:00Z")), {
    data,
    notice: null,
    readOnly: false,
    serialized: storage.getItem(STORAGE_KEY),
  });
});

test("破損した保存内容を残したまま、通知付きでデモを返す", () => {
  const corrupted = '{"version":1, "vehicles":';
  const now = new Date("2026-12-01T15:00:00Z");
  const storage = memoryStorage(corrupted);
  const result = loadData(storage, now);

  assert.deepEqual(result.data, createSeed(now));
  assert.match(result.notice, /読み込めなかった/);
  assert.equal(result.readOnly, true);
  assert.equal(result.serialized, corrupted);
  assert.equal(storage.getItem(STORAGE_KEY), corrupted);
});

test("ストレージの書き込み失敗を呼び出し側へ返す", () => {
  const error = new Error("QuotaExceededError");
  const storage = {
    setItem() {
      throw error;
    },
  };

  assert.throws(
    () => saveData(storage, validBackup()),
    (reason) => reason === error,
  );
});

test("端末時計を巻き戻しても未来に見える保存済みの帰着記録をそのまま読み込む", () => {
  const data = validBackup();
  const serialized = stringifyBackup(data);
  const storage = memoryStorage(serialized);
  const rolledBack = new Date("2026-12-01T00:00:00Z");

  assert.deepEqual(loadData(storage, rolledBack), {
    data,
    notice: null,
    readOnly: false,
    serialized,
  });
  assert.equal(storage.getItem(STORAGE_KEY), serialized);
});

test("帰着時刻が端末時計より1分未来のバックアップをインポート時は拒否する", () => {
  const serialized = stringifyBackup(validBackup());
  assert.throws(
    () => parseBackupAt(serialized, new Date("2026-12-01T00:54:00Z")),
    /現在より後の帰着日時/,
  );
});

test("帰着時刻が端末時計と同じ分のバックアップは復元できる", () => {
  const data = validBackup();
  assert.deepEqual(parseBackupAt(stringifyBackup(data), new Date("2026-12-01T00:55:00Z")), data);
});

test("未来の予約や車検日を含むバックアップを復元できる", () => {
  const data = validBackup();
  data.reservations.push(
    nextReservation(data, { start: "2027-04-01T09:00", end: "2027-04-01T10:00" }),
  );
  assert.deepEqual(parseBackup(stringifyBackup(data)), data);
});

const invalidStoredValues = [
  ["空文字", ""],
  ["空白だけ", " \r\n"],
  ["JSONのnull", "null"],
  [
    "未知の予約状態",
    JSON.stringify({
      ...validBackup(),
      reservations: [{ ...validBackup().reservations[0], status: "unknown" }],
    }),
  ],
  ["存在しない車両への参照", JSON.stringify({ ...validBackup(), vehicles: [] })],
];

for (const [description, serialized] of invalidStoredValues) {
  test(description + "の保存データを上書きせずに保護する", () => {
    const values = memoryStorage(serialized);
    const storage = {
      getItem: values.getItem,
      setItem() {
        assert.fail("Invalid stored data was overwritten");
      },
    };
    const now = new Date("2026-12-01T00:00:00Z");
    const result = loadData(storage, now);

    assert.deepEqual(result.data, createSeed(now));
    assert.equal(result.readOnly, true);
    assert.ok(result.notice);
    assert.equal(result.serialized, serialized);
    assert.equal(storage.getItem(STORAGE_KEY), serialized);
  });
}

test("空のデータセットは入力済みデータとして読み込み、デモで置換しない", () => {
  const data = { version: 1, vehicles: [], reservations: [], trips: [] };
  const serialized = stringifyBackup(data);
  const storage = memoryStorage(serialized);

  assert.deepEqual(loadData(storage, new Date("2026-12-01T00:00:00Z")), {
    data,
    notice: null,
    readOnly: false,
    serialized,
  });
});

test("不正なバックアップを検証した後も保存済みのコピーを読み込める", () => {
  const data = validBackup();
  const serialized = stringifyBackup(data);
  const storage = memoryStorage(serialized);
  const damagedBackup = { ...data, reservations: [] };

  assert.throws(() => parseBackup(stringifyBackup(damagedBackup)), /存在しない予約/);
  assert.equal(storage.getItem(STORAGE_KEY), serialized);
  assert.deepEqual(loadData(storage, new Date("2026-12-01T10:00:00Z")).data, data);
});
