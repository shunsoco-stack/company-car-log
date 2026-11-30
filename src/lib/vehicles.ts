import { isDate } from "./dates";
import type { Vehicle, VehicleStatus } from "./types";

export const vehicleStatuses: Record<VehicleStatus, string> = {
  active: "稼働",
  maintenance: "整備中",
  inactive: "使用停止",
};

export function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value);
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function validateVehicle(vehicle: Vehicle): string | null {
  if (!isIdentifier(vehicle.id)) return "車両IDが無効です。";
  if (!vehicle.name.trim()) return "車両の呼び名を入力してください。";
  if (!vehicle.category.trim()) return "車両の区分を入力してください。";
  if (!vehicle.fuel.trim()) return "燃料を入力してください。";
  if (vehicle.inspectionDate && !isDate(vehicle.inspectionDate)) return "車検日が無効です。";
  if (!isNonNegativeInteger(vehicle.odometer))
    return "現在のメーターは0以上の整数で入力してください。";
  if (!Object.hasOwn(vehicleStatuses, vehicle.status)) return "車両の状態を選択してください。";
  return null;
}

function normalizeSearch(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("ja-JP");
}

export function filterVehicles(vehicles: readonly Vehicle[], status = "", query = ""): Vehicle[] {
  const keyword = normalizeSearch(query);
  return vehicles.filter(
    (vehicle) =>
      (!status || vehicle.status === status) &&
      (!keyword ||
        [vehicle.name, vehicle.category, vehicle.fuel].some((value) =>
          normalizeSearch(value).includes(keyword),
        )),
  );
}

export function resolveVehicleOdometer(
  input: string,
  openedOdometer?: number,
  currentOdometer?: number,
): number {
  if (
    openedOdometer !== undefined &&
    currentOdometer !== undefined &&
    input === String(openedOdometer)
  ) {
    return currentOdometer;
  }

  const value = Number(input);
  return /^\d+$/.test(input) && isNonNegativeInteger(value) ? value : NaN;
}
