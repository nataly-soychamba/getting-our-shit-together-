import Link from "next/link";
import { Suspense } from "react";
import { NewTripForm } from "@/components/trip-forms";
import { Empty, Loading, PageHeader, Section } from "@/components/ui";
import { getTrips } from "@/lib/data";

export default function TripsPage() {
  return (
    <>
      <PageHeader title="Trips" subtitle="Trip expenses are kept apart from the month and settled on their own." back="/more" />
      <Suspense fallback={<Loading />}>
        <TripList />
      </Suspense>
      <Section title="New trip">
        <NewTripForm />
      </Section>
    </>
  );
}

async function TripList() {
  const trips = await getTrips();
  return (
    <Section title="Trips">
      {trips.length === 0 ? (
        <Empty>No trips yet.</Empty>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
          {trips.map((t) => (
            <li key={t.id}>
              <Link href={`/trips/${t.id}`} className="flex items-center justify-between px-4 py-3">
                <span className="font-medium">{t.name}</span>
                <span className={`text-xs ${t.status === "settled" ? "text-brand-700" : "text-amber-700"}`}>
                  {t.status === "settled" ? "Settled" : "Open"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
