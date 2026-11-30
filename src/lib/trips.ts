import { isDateTime } from "./dates";
import type { Dataset, Reservation, Trip, Vehicle } from "./types";
import { isIdentifier, isNonNegativeInteger } from "./vehicles";

type TripResult = { data: Dataset } | { error: string; warnings?: string[] };

export function calculateDistance(departure: number, returned: number): number {
  return Math.max(0, returned - departure);
}

export function parseFuelLiters(value: string): number | null {
  const trimmed = value.trim();
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmed)) return null;

  const [whole, fraction = ""] = trimmed.split(".");
  const centiliters = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return isNonNegativeInteger(centiliters) ? centiliters : null;
}

export function formatFuelLiters(centiliters: number): string {
  const hundredths = String(centiliters % 100).padStart(2, "0");
  return `${Math.floor(centiliters / 100)}.${hundredths}`;
}

export function previousReturnOdometer(
  trips: readonly Trip[],
  vehicleId: string,
  returnedAt: string,
): number | null {
  let previous: Trip | undefined;

  for (const trip of trips) {
    if (
      trip.vehicleId === vehicleId &&
      trip.returnedAt <= returnedAt &&
      (!previous || trip.returnedAt >= previous.returnedAt)
    ) {
      previous = trip;
    }
  }

  return previous?.returnOdometer ?? null;
}

export function odometerWarnings(trip: Trip, vehicle: Vehicle, trips: readonly Trip[]): string[] {
  const warnings: string[] = [];
  const otherTrips = trips.filter(
    (entry) => entry.id !== trip.id && entry.vehicleId === vehicle.id,
  );
  const previousOdometer = previousReturnOdometer(otherTrips, vehicle.id, trip.returnedAt);
  const referenceOdometer = previousOdometer ?? (otherTrips.length === 0 ? vehicle.odometer : null);

  if (trip.returnOdometer < trip.departureOdometer) {
    warnings.push("帰着メーターが出発メーターを下回っています。この走行距離は0 kmになります。");
  }
  if (referenceOdometer !== null && trip.departureOdometer < referenceOdometer) {
    const referenceLabel = previousOdometer === null ? "車両の現在" : "前回帰着時の";
    warnings.push(
      `出発メーターが${referenceLabel}メーター（${referenceOdometer} km）を下回っています。`,
    );
  }

  let next: Trip | undefined;
  for (const entry of otherTrips) {
    if (entry.returnedAt > trip.returnedAt && (!next || entry.returnedAt < next.returnedAt)) {
      next = entry;
    }
  }
  if (next && trip.returnOdometer > next.departureOdometer) {
    warnings.push(
      `帰着メーターが次の走行の出発メーター（${next.departureOdometer} km）を上回っています。`,
    );
  }

  return warnings;
}

export function validateTrip(trip: Trip, reservation: Reservation): string | null {
  if (!isIdentifier(trip.id)) return "走行記録IDが無効です。";
  if (
    reservation.status !== "active" ||
    reservation.id !== trip.reservationId ||
    reservation.vehicleId !== trip.vehicleId ||
    reservation.person !== trip.person
  ) {
    return "有効な予約を選択してください。";
  }
  if (!isDateTime(trip.returnedAt) || trip.returnedAt < reservation.start) {
    return "出発以降の帰着日時を入力してください。";
  }
  if (!isNonNegativeInteger(trip.departureOdometer) || !isNonNegativeInteger(trip.returnOdometer)) {
    return "出発と帰着のメーターは0以上の整数で入力してください。";
  }
  if (
    trip.fuelCentiliters !== null &&
    (!isNonNegativeInteger(trip.fuelCentiliters) || trip.fuelCentiliters === 0)
  ) {
    return "給油量は0より大きい数値を小数第2位まで入力してください。";
  }
  if (
    trip.fuelYen !== null &&
    (trip.fuelCentiliters === null || !isNonNegativeInteger(trip.fuelYen))
  ) {
    return "給油金額は0以上の整数で入力してください。";
  }

  return null;
}

export function recordTrip(
  dataset: Dataset,
  trip: Trip,
  confirmed = false,
  now?: string,
): TripResult {
  const vehicle = dataset.vehicles.find((entry) => entry.id === trip.vehicleId);
  const reservation = dataset.reservations.find((entry) => entry.id === trip.reservationId);
  if (!vehicle || !reservation) return { error: "車両または予約が見つかりません。" };
  if (
    dataset.trips.some((entry) => entry.id === trip.id || entry.reservationId === reservation.id)
  ) {
    return { error: "この予約の走行はすでに記録されています。" };
  }

  const error = validateTrip(trip, reservation);
  if (error) return { error };
  if (now && trip.returnedAt > now)
    return { error: "帰着日時は現在以前の時刻を入力してください。" };

  const warnings = odometerWarnings(trip, vehicle, dataset.trips);
  if (warnings.length && !confirmed) {
    return { error: "メーターの値を確認してください。", warnings };
  }

  const hasLaterTrip = dataset.trips.some(
    (entry) => entry.vehicleId === vehicle.id && entry.returnedAt > trip.returnedAt,
  );
  const vehicles = hasLaterTrip
    ? dataset.vehicles
    : dataset.vehicles.map((entry) =>
        entry.id === vehicle.id ? { ...entry, odometer: trip.returnOdometer } : entry,
      );

  return { data: { ...dataset, vehicles, trips: [...dataset.trips, trip] } };
}
