import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ReservationDetail } from "@/components/reservations/reservation-detail";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReservationDetail />
    </Suspense>
  );
}
