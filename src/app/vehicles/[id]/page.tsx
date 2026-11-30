import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { VehicleDetail } from "@/components/vehicles/vehicle-detail";
import { staticRecordParams } from "@/lib/routes";

export const generateStaticParams = staticRecordParams;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <VehicleDetail id={id} />
    </Suspense>
  );
}
