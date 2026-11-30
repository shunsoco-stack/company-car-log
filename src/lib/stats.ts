import { calculateDistance } from "./trips";
import type { DateRange, Trip, Vehicle } from "./types";

export interface TripSummary {
  id: string;
  name: string;
  distance: number;
  count: number;
  fuelCentiliters: number;
  fuelYen: number;
}

function emptySummary(id: string, name: string): TripSummary {
  return { id, name, distance: 0, count: 0, fuelCentiliters: 0, fuelYen: 0 };
}

export function aggregateTrips(
  trips: readonly Trip[],
  vehicles: readonly Vehicle[],
  range: DateRange,
  group: "vehicle" | "person",
): TripSummary[] {
  const vehicleNames = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.name]));
  const summaries = new Map<string, TripSummary>();

  for (const trip of trips) {
    const date = trip.returnedAt.slice(0, 10);
    if (date < range.start || date > range.end) continue;

    const id = group === "vehicle" ? trip.vehicleId : trip.person;
    const name = group === "vehicle" ? (vehicleNames.get(id) ?? "未登録の車両") : trip.person;
    const summary = summaries.get(id) ?? emptySummary(id, name);
    summary.distance += calculateDistance(trip.departureOdometer, trip.returnOdometer);
    summary.count += 1;
    summary.fuelCentiliters += trip.fuelCentiliters ?? 0;
    summary.fuelYen += trip.fuelYen ?? 0;
    summaries.set(id, summary);
  }

  return [...summaries.values()].sort(
    (left, right) => right.distance - left.distance || left.name.localeCompare(right.name, "ja"),
  );
}
