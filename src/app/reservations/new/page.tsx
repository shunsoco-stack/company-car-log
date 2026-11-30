import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { NewReservationScreen } from "@/components/reservations/new-reservation-screen";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NewReservationScreen />
    </Suspense>
  );
}
