"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, EmptyState, Panel } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { addMinutes, isDate, isDateTime } from "@/lib/dates";
import { validateReservation } from "@/lib/reservations";
import { recordPath } from "@/lib/routes";
import type { Reservation, Vehicle } from "@/lib/types";
import { vehicleStatuses } from "@/lib/vehicles";

type ReservationFields = Pick<
  Reservation,
  "vehicleId" | "purpose" | "destination" | "person" | "start" | "end"
>;

type ReservationFormProps = {
  vehicles: Vehicle[];
  initial: ReservationFields;
  reservation?: Reservation;
  onClose?: () => void;
};

export function draftReservation(vehicles: Vehicle[], now: string, query: URLSearchParams) {
  const preferredVehicle = query.get("vehicle") ?? query.get("vehicleId");
  const vehicle = vehicles.find(({ id }) => id === preferredVehicle) ?? vehicles[0];
  const selectedDate = query.get("date") ?? "";
  const selectedStart = query.get("start") ?? "";
  const selectedEnd = query.get("end") ?? "";
  const minutesToNextSlot = 15 - (Number(now.slice(-2)) % 15);
  const defaultStart = addMinutes(now, minutesToNextSlot);
  const start = isDateTime(selectedStart)
    ? selectedStart
    : isDate(selectedDate) && selectedDate !== now.slice(0, 10)
      ? `${selectedDate}T09:00`
      : defaultStart;

  return {
    vehicleId: vehicle?.id ?? "",
    person: "",
    purpose: "",
    destination: "",
    start,
    end: isDateTime(selectedEnd) && selectedEnd > start ? selectedEnd : addMinutes(start, 60),
  };
}

export function ReservationForm({ vehicles, initial, reservation, onClose }: ReservationFormProps) {
  const { data, commit } = useApp();
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const submittedSuccessfully = useRef(false);
  const editHeading = useRef<HTMLHeadingElement>(null);
  const isEditing = reservation !== undefined;

  useEffect(() => {
    if (isEditing) editHeading.current?.focus();
  }, [isEditing]);

  function change(field: keyof ReservationFields, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || submittedSuccessfully.current) return;

    if (reservation) {
      const current = data.reservations.find(({ id }) => id === reservation.id);
      if (
        current?.status !== "active" ||
        data.trips.some((trip) => trip.reservationId === current.id)
      ) {
        setError("この予約の状態が変わりました。詳細を確認してください。");
        return;
      }
    }

    const saved: Reservation = {
      ...form,
      id: reservation?.id ?? crypto.randomUUID(),
      person: form.person.trim(),
      purpose: form.purpose.trim(),
      destination: form.destination.trim(),
      status: "active",
    };
    const validationError = validateReservation(data, saved);
    if (validationError) {
      setError(validationError);
      return;
    }

    const reservations = reservation
      ? data.reservations.map((entry) => (entry.id === saved.id ? saved : entry))
      : [...data.reservations, saved];

    if (!commit({ ...data, reservations })) {
      setError("予約を保存できませんでした。ページ上部のお知らせを確認してください。");
      return;
    }
    submittedSuccessfully.current = true;
    if (onClose) {
      onClose();
      return;
    }
    router.push(recordPath("reservations", saved.id));
  }

  if (!vehicles.length) {
    return (
      <EmptyState>
        <p>稼働中の車両がありません。車両一覧で、予約したい車両の状態を確認してください。</p>
        <Link className="button button-secondary" href="/vehicles">
          車両一覧へ
        </Link>
      </EmptyState>
    );
  }

  return (
    <Panel className="stack">
      {isEditing && (
        <h2 ref={editHeading} tabIndex={-1}>
          予約を編集
        </h2>
      )}
      <form className="form-grid" onSubmit={submit}>
        <label className="field">
          <span>車両</span>
          <select
            required
            value={vehicles.some(({ id }) => id === form.vehicleId) ? form.vehicleId : ""}
            onChange={(event) => change("vehicleId", event.target.value)}
          >
            <option value="" disabled>
              車両を選択
            </option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.name}
                {vehicle.status !== "active" ? `（${vehicleStatuses[vehicle.status]}）` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>予約者</span>
          <input
            required
            maxLength={80}
            value={form.person}
            onChange={(event) => change("person", event.target.value)}
          />
        </label>
        <label className="field">
          <span>出発日時</span>
          <input
            type="datetime-local"
            required
            value={form.start}
            onChange={(event) => change("start", event.target.value)}
          />
        </label>
        <label className="field">
          <span>返却予定日時</span>
          <input
            type="datetime-local"
            required
            value={form.end}
            onChange={(event) => change("end", event.target.value)}
          />
        </label>
        <label className="field">
          <span>利用目的</span>
          <input
            required
            maxLength={160}
            value={form.purpose}
            onChange={(event) => change("purpose", event.target.value)}
          />
        </label>
        <label className="field">
          <span>
            行き先 <Badge>任意</Badge>
          </span>
          <input
            maxLength={160}
            value={form.destination}
            onChange={(event) => change("destination", event.target.value)}
          />
        </label>
        {error && (
          <p className="field-wide notice notice-error" role="alert">
            {error}
          </p>
        )}
        <div className="field-wide form-actions">
          {onClose ? (
            <button className="button button-secondary" type="button" onClick={onClose}>
              編集をやめる
            </button>
          ) : (
            <Link className="button button-secondary" href="/">
              予約一覧へ
            </Link>
          )}
          <button className="button button-primary" type="submit">
            {reservation ? "変更を保存" : "予約を保存"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
