import { isDateTime, toJstDateTime } from "./dates";
import { findConflict } from "./reservations";
import { createSeed } from "./seed";
import { validateTrip } from "./trips";
import type { Dataset, Reservation, Trip, Vehicle } from "./types";
import { isIdentifier, validateVehicle } from "./vehicles";

export const STORAGE_KEY = "company-car-log:v1";

type DataStorage = Pick<Storage, "getItem" | "setItem">;

type LoadedData = {
  data: Dataset;
  notice: string | null;
  serialized: string;
  readOnly: boolean;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVehicle(value: unknown): value is Vehicle {
  return (
    isObject(value) &&
    isIdentifier(value.id) &&
    typeof value.name === "string" &&
    typeof value.category === "string" &&
    typeof value.fuel === "string" &&
    typeof value.inspectionDate === "string" &&
    typeof value.odometer === "number" &&
    (value.status === "active" || value.status === "maintenance" || value.status === "inactive")
  );
}

function isReservation(value: unknown): value is Reservation {
  return (
    isObject(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.vehicleId) &&
    typeof value.person === "string" &&
    value.person.trim() !== "" &&
    typeof value.purpose === "string" &&
    value.purpose.trim() !== "" &&
    typeof value.destination === "string" &&
    isDateTime(value.start) &&
    isDateTime(value.end) &&
    value.start < value.end &&
    (value.status === "active" || value.status === "cancelled")
  );
}

function isTrip(value: unknown): value is Trip {
  return (
    isObject(value) &&
    isIdentifier(value.id) &&
    isIdentifier(value.reservationId) &&
    isIdentifier(value.vehicleId) &&
    typeof value.person === "string" &&
    typeof value.returnedAt === "string" &&
    typeof value.departureOdometer === "number" &&
    typeof value.returnOdometer === "number" &&
    (value.fuelCentiliters === null || typeof value.fuelCentiliters === "number") &&
    (value.fuelYen === null || typeof value.fuelYen === "number") &&
    typeof value.comment === "string" &&
    typeof value.hasIssue === "boolean"
  );
}

export function stringifyBackup(data: Dataset): string {
  return JSON.stringify(data, null, 2);
}

export function parseBackup(contents: string, current = new Date()): Dataset {
  return parseDataset(contents, toJstDateTime(current));
}

function parseDataset(contents: string, latestReturn?: string): Dataset {
  if (!contents.trim()) throw new Error("バックアップのファイルが空です。");

  let value: unknown;
  try {
    value = JSON.parse(contents.trim());
  } catch {
    throw new Error("バックアップをJSONとして読み込めません。");
  }

  if (!isObject(value) || value.version !== 1) {
    throw new Error("対応しているバックアップの形式ではありません。");
  }
  if (!Array.isArray(value.vehicles) || !value.vehicles.every(isVehicle)) {
    throw new Error("バックアップの車両データが無効です。");
  }
  if (!Array.isArray(value.reservations) || !value.reservations.every(isReservation)) {
    throw new Error("バックアップの予約データが無効です。");
  }
  if (!Array.isArray(value.trips) || !value.trips.every(isTrip)) {
    throw new Error("バックアップの走行記録が無効です。");
  }

  const { vehicles, reservations, trips } = value;
  const vehiclesById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  if (vehiclesById.size !== vehicles.length) throw new Error("車両IDが重複しています。");
  for (const vehicle of vehicles) {
    const error = validateVehicle(vehicle);
    if (error) throw new Error(`バックアップの車両データが無効です。${error}`);
  }

  const reservationsById = new Map(
    reservations.map((reservation) => [reservation.id, reservation]),
  );
  if (reservationsById.size !== reservations.length) throw new Error("予約IDが重複しています。");

  const lastActiveByVehicle = new Map<string, Reservation>();
  const orderedReservations = reservations
    .slice()
    .sort((left, right) => left.start.localeCompare(right.start));
  for (const reservation of orderedReservations) {
    if (!vehiclesById.has(reservation.vehicleId)) {
      throw new Error("バックアップの予約が存在しない車両を参照しています。");
    }
    if (reservation.status === "cancelled") continue;

    const previous = lastActiveByVehicle.get(reservation.vehicleId);
    if (previous && findConflict([previous], reservation)) {
      throw new Error("バックアップに時間帯が重複する予約があります。");
    }
    lastActiveByVehicle.set(reservation.vehicleId, reservation);
  }

  const tripIds = new Set<string>();
  const recordedReservationIds = new Set<string>();
  for (const trip of trips) {
    if (tripIds.has(trip.id)) throw new Error("走行記録IDが重複しています。");
    if (recordedReservationIds.has(trip.reservationId)) {
      throw new Error("同じ予約の走行記録が重複しています。");
    }
    const reservation = reservationsById.get(trip.reservationId);
    if (!reservation) throw new Error("バックアップの走行記録が存在しない予約を参照しています。");

    const error = validateTrip(trip, reservation);
    if (error) throw new Error(`バックアップの走行記録が無効です。${error}`);
    if (latestReturn !== undefined && trip.returnedAt > latestReturn) {
      throw new Error(
        "バックアップに現在より後の帰着日時があります。端末の日時を確認してください。",
      );
    }
    tripIds.add(trip.id);
    recordedReservationIds.add(trip.reservationId);
  }

  return { version: 1, vehicles, reservations, trips };
}

export function saveData(storage: Pick<DataStorage, "setItem">, data: Dataset): string {
  const serialized = JSON.stringify(data);
  storage.setItem(STORAGE_KEY, serialized);
  return serialized;
}

export function loadData(storage: DataStorage, current: Date): LoadedData {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === null) {
    const data = createSeed(current);
    return { data, notice: null, serialized: saveData(storage, data), readOnly: false };
  }

  try {
    // A device clock change can make a previously recorded return look like a future trip.
    return { data: parseDataset(saved), notice: null, serialized: saved, readOnly: false };
  } catch {
    return {
      data: createSeed(current),
      notice:
        "保存データを読み込めなかったため、デモデータを表示しています。元のデータは「バックアップ」画面から取り出せます。",
      serialized: saved,
      readOnly: true,
    };
  }
}
