import { Suspense } from "react";
import { AddExpenses } from "@/components/add-expenses";
import { Loading, PageHeader } from "@/components/ui";
import { getOpenTrips, getSettings } from "@/lib/data";
import { todayIso } from "@/lib/months";

export default function AddPage() {
  return (
    <>
      <PageHeader title="Add expenses" subtitle="Snap it, check it, save it." />
      <Suspense fallback={<Loading />}>
        <AddContent />
      </Suspense>
    </>
  );
}

async function AddContent() {
  const [settings, trips] = await Promise.all([getSettings(), getOpenTrips()]);
  return <AddExpenses today={todayIso()} defaultShare={settings.philipShare} trips={trips} />;
}
