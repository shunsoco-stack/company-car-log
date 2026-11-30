import { formatDateTime, isDateTime } from "./dates";
import type { Dataset, Reservation, Trip } from "./types";
import { isIdentifier } from "./vehicles";

export type ReservationStatus = "cancelled" | "recorded" | "upcoming" | "in-use" | "unrecorded";

export function findConflict(
  reservations: readonly Reservation[],
  candidate: Omit<Reservation, "id"> & { id?: string },
): Reservation | undefined {
  if (candidate.status === "cancelled") return undefined;

  return reservations.find(
    (reservation) =>
      reservation.status === "active" &&
      reservation.id !== candidate.id &&
      reservation.vehicleId === candidate.vehicleId &&
      reservation.start < candidate.end &&
      candidate.start < reservation.end,
  );
}

export function getReservationStatus(
  reservation: Reservation,
  trips: readonly Trip[],
  now: string,
): ReservationStatus {
  if (reservation.status === "cancelled") return "cancelled";
  if (trips.some((trip) => trip.reservationId === reservation.id)) return "recorded";
  if (reservation.start > now) return "upcoming";
  if (reservation.end < now) return "unrecorded";
  return "in-use";
}

export function getUnrecordedReservations(
  reservations: readonly Reservation[],
  trips: readonly Trip[],
  now: string,
): Reservation[] {
  const recorded = new Set(trips.map((trip) => trip.reservationId));

  return reservations
    .filter(
      (reservation) =>
        reservation.status === "active" && reservation.end < now && !recorded.has(reservation.id),
    )
    .sort((left, right) => left.end.localeCompare(right.end));
}

export function validateReservation(dataset: Dataset, reservation: Reservation): string | null {
  if (!isIdentifier(reservation.id)) return "予約IDが無効です。";
  if (reservation.status !== "active" && reservation.status !== "cancelled") {
    return "予約の状態が無効です。";
  }

  const vehicle = dataset.vehicles.find((entry) => entry.id === reservation.vehicleId);
  if (!vehicle) return "車両を選択してください。";
  if (!reservation.person.trim()) return "予約者の名前を入力してください。";
  if (!reservation.purpose.trim()) return "利用目的を入力してください。";
  if (!isDateTime(reservation.start) || !isDateTime(reservation.end)) {
    return "出発と返却の日時を入力してください。";
  }
  if (reservation.start >= reservation.end) return "返却は出発より後の時刻にしてください。";
  if (dataset.trips.some((trip) => trip.reservationId === reservation.id)) {
    return "走行記録がある予約は変更できません。";
  }

  if (reservation.status === "active" && vehicle.status !== "active") {
    return "現在、この車両は予約できません。";
  }

  const conflict = findConflict(dataset.reservations, reservation);
  if (conflict) {
    return `この車両は ${formatDateTime(conflict.start)} 〜 ${formatDateTime(conflict.end)} に予約されています。`;
  }

  return null;
}
