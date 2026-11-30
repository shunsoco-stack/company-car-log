"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/components/app-context";
import { Badge, Panel } from "@/components/ui";
import { isDateTime } from "@/lib/dates";
import { recordPath } from "@/lib/routes";
import {
  calculateDistance,
  odometerWarnings,
  parseFuelLiters,
  previousReturnOdometer,
  recordTrip,
} from "@/lib/trips";
import type { Reservation, Trip, Vehicle } from "@/lib/types";

type TripFormProps = {
  reservation: Reservation;
  vehicle: Vehicle;
  now: string;
  onClose: () => void;
};

const numberFormat = new Intl.NumberFormat("ja-JP");

function parseInteger(value: string) {
  const number = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(number) ? number : null;
}

export function TripForm({ reservation, vehicle, now, onClose }: TripFormProps) {
  const { data, commit } = useApp();
  const router = useRouter();
  const [returnedAt, setReturnedAt] = useState(reservation.end < now ? reservation.end : now);
  const [departure, setDeparture] = useState(() =>
    String(previousReturnOdometer(data?.trips ?? [], vehicle.id, returnedAt) ?? vehicle.odometer),
  );
  const [returned, setReturned] = useState("");
  const [refueled, setRefueled] = useState(false);
  const [liters, setLiters] = useState("");
  const [amount, setAmount] = useState("");
  const [hasIssue, setHasIssue] = useState(false);
  const [comment, setComment] = useState("");
  const [confirmedKey, setConfirmedKey] = useState("");
  const [error, setError] = useState("");
  const submittedSuccessfully = useRef(false);
  const formHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    formHeading.current?.focus();
  }, []);

  if (!data) return null;

  const departureOdometer = parseInteger(departure);
  const returnOdometer = parseInteger(returned);
  const knownDistance = departureOdometer !== null && returnOdometer !== null;
  const fuelCentiliters = refueled ? parseFuelLiters(liters) : null;
  const fuelYen = refueled ? parseInteger(amount) : null;
  const draft: Trip | null = knownDistance
    ? {
        id: "",
        reservationId: reservation.id,
        vehicleId: vehicle.id,
        person: reservation.person,
        returnedAt,
        departureOdometer,
        returnOdometer,
        fuelCentiliters,
        fuelYen,
        comment: comment.trim(),
        hasIssue,
      }
    : null;
  const previousOdometer = isDateTime(returnedAt)
    ? previousReturnOdometer(data.trips, vehicle.id, returnedAt)
    : null;
  const warnings =
    draft && isDateTime(returnedAt) ? odometerWarnings(draft, vehicle, data.trips) : [];
  const warningKey = JSON.stringify([departure, returned, returnedAt, warnings]);
  const confirmed = confirmedKey === warningKey;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittedSuccessfully.current) return;
    if (!data || !draft) {
      setError("メーターは 0 以上の整数で入力してください。");
      return;
    }
    if (refueled && (!fuelCentiliters || (amount !== "" && fuelYen === null))) {
      setError("給油量は 0 より大きい小数第2位までの数、金額は 0 以上の整数で入力してください。");
      return;
    }

    const trip = { ...draft, id: crypto.randomUUID() };
    const result = recordTrip(data, trip, confirmed, now);
    if ("error" in result) {
      setError(result.error);
      return;
    }

    if (!commit(result.data)) {
      setError("走行記録を保存できませんでした。ページ上部のお知らせを確認してください。");
      return;
    }
    submittedSuccessfully.current = true;
    router.push(recordPath("trips", trip.id));
  }

  return (
    <Panel id="record-form">
      <div className="section-heading">
        <div>
          <h2 ref={formHeading} tabIndex={-1}>
            走行を記録する
          </h2>
          <p className="muted">
            {vehicle.name} · {reservation.person}
          </p>
        </div>
      </div>
      <form className="form-grid" onSubmit={submit} onChange={() => setError("")}>
        <label className="field field-wide">
          <span>帰着日時（日本時間）</span>
          <input
            type="datetime-local"
            required
            min={reservation.start}
            max={now}
            value={returnedAt}
            onChange={(event) => setReturnedAt(event.target.value)}
          />
        </label>
        <label className="field">
          <span>出発時のメーター（km）</span>
          <input
            inputMode="numeric"
            pattern="[0-9]+"
            required
            value={departure}
            onChange={(event) => setDeparture(event.target.value)}
          />
        </label>
        <label className="field">
          <span>帰着時のメーター（km）</span>
          <input
            inputMode="numeric"
            pattern="[0-9]+"
            required
            value={returned}
            onChange={(event) => setReturned(event.target.value)}
          />
        </label>
        <dl className="detail-grid record-summary field-wide" aria-live="polite">
          <div>
            <dt>前回の帰着メーター</dt>
            <dd className="numeric">
              {previousOdometer === null
                ? "記録なし"
                : `${numberFormat.format(previousOdometer)} km`}
            </dd>
          </div>
          <div>
            <dt>走行距離</dt>
            <dd className="numeric">
              {knownDistance
                ? `${numberFormat.format(calculateDistance(departureOdometer, returnOdometer))} km`
                : "—"}
            </dd>
          </div>
        </dl>
        {warnings.length > 0 && (
          <div className="field-wide notice notice-warning stack">
            <div>
              <strong>メーターを確認してください</strong>
              <ul>
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
            <label className="choice-control">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmedKey(event.target.checked ? warningKey : "")}
              />
              入力したメーターを確認しました
            </label>
          </div>
        )}
        <label className="field">
          <span>給油</span>
          <select
            value={refueled ? "yes" : "no"}
            onChange={(event) => setRefueled(event.target.value === "yes")}
          >
            <option value="no">しなかった</option>
            <option value="yes">した</option>
          </select>
        </label>
        <label className="field">
          <span>異常・傷</span>
          <select
            value={hasIssue ? "yes" : "no"}
            onChange={(event) => setHasIssue(event.target.value === "yes")}
          >
            <option value="no">なし</option>
            <option value="yes">あり</option>
          </select>
        </label>
        {refueled && (
          <>
            <label className="field">
              <span>給油量（L）</span>
              <input
                inputMode="decimal"
                required
                value={liters}
                onChange={(event) => setLiters(event.target.value)}
              />
            </label>
            <label className="field">
              <span>
                給油金額（円） <Badge>任意</Badge>
              </span>
              <input
                inputMode="numeric"
                pattern="[0-9]+"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
          </>
        )}
        <label className="field field-wide">
          <span>
            コメント <Badge>任意</Badge>
          </span>
          <textarea
            rows={4}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>
        {error && (
          <p className="field-wide notice notice-error" role="alert">
            {error}
          </p>
        )}
        <div className="field-wide form-actions">
          <button className="button button-secondary" type="button" onClick={onClose}>
            入力をやめる
          </button>
          <button className="button button-primary" type="submit">
            走行記録を保存
          </button>
        </div>
      </form>
    </Panel>
  );
}
