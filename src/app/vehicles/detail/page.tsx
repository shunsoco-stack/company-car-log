import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { VehicleDetail } from "@/components/vehicles/vehicle-detail";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <VehicleDetail />
    </Suspense>
  );
}
