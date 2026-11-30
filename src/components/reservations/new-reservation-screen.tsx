"use client";

import { useSearchParams } from "next/navigation";
import { useApp } from "@/components/app-context";
import { BackLink, Loading, PageHeading } from "@/components/ui";
import { draftReservation, ReservationForm } from "./reservation-form";

export function NewReservationScreen() {
  const { data, now } = useApp();
  const search = useSearchParams();

  if (!data || !now || !search) return <Loading />;

  const vehicles = data.vehicles.filter((vehicle) => vehicle.status === "active");

  return (
    <div className="stack">
      <BackLink href="/">予約一覧</BackLink>
      <PageHeading
        title="予約を作成"
        description="車両と利用する日時を指定してください。日時は日本時間です。"
      />
      <ReservationForm
        key={search.toString()}
        vehicles={vehicles}
        initial={draftReservation(vehicles, now, new URLSearchParams(search))}
      />
    </div>
  );
}
