import { formatDateTime } from "./dates";
import { calculateDistance, formatFuelLiters } from "./trips";
import type { Trip, Vehicle } from "./types";

function csvCell(value: string | number): string {
  let text = String(value);

  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]/u.test(text)) {
    text = `'${text}`;
  }

  return /[,"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildTripCsv(trips: readonly Trip[], vehicles: readonly Vehicle[]): string {
  const names = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.name]));
  const header = [
    "帰着日時（日本時間）",
    "車両",
    "予約者",
    "出発メーター（km）",
    "帰着メーター（km）",
    "走行距離（km）",
    "給油量（L）",
    "給油金額（円）",
    "異常・傷",
    "コメント",
  ];
  const records = [...trips]
    .sort((left, right) => right.returnedAt.localeCompare(left.returnedAt))
    .map((trip) => [
      formatDateTime(trip.returnedAt),
      names.get(trip.vehicleId) ?? "未登録の車両",
      trip.person,
      trip.departureOdometer,
      trip.returnOdometer,
      calculateDistance(trip.departureOdometer, trip.returnOdometer),
      trip.fuelCentiliters === null ? "" : formatFuelLiters(trip.fuelCentiliters),
      trip.fuelYen ?? "",
      trip.hasIssue ? "あり" : "なし",
      trip.comment,
    ]);
  const csv = [header, ...records].map((record) => record.map(csvCell).join(",")).join("\r\n");
  return `\uFEFF${csv}\r\n`;
}

export function tripCsvFilename(vehicleName: string, date: string): string {
  const safeName = vehicleName
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, "_")
    .trim()
    .replace(/[. ]+$/, "");
  return `走行記録_${safeName || "全車両"}_${date.slice(0, 10)}.csv`;
}
