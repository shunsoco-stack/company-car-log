import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { TripDetail } from "@/components/trips/trip-detail";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TripDetail />
    </Suspense>
  );
}
