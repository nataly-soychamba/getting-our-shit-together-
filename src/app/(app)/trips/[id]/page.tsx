import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteTrip, reopenTrip } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { ExpenseList } from "@/components/expense-list";
import { SettlementCard } from "@/components/settlement-card";
import { SettleTripForm } from "@/components/trip-forms";
import { Empty, Loading, PageHeader, Section } from "@/components/ui";
import { getOpenTrips, getSettings, getTrip } from "@/lib/data";
import { addMonths, currentMonth, formatMonth } from "@/lib/months";

export default function TripPage(props: PageProps<"/trips/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <TripContent {...props} />
    </Suspense>
  );
}

async function TripContent({ params }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  const tripId = Number(id);
  if (!Number.isInteger(tripId)) notFound();
  const [data, settings, openTrips] = await Promise.all([getTrip(tripId), getSettings(), getOpenTrips()]);
  if (!data) notFound();
  const { trip, expenses, settlement, plans, adjustments } = data;
  const trips = trip.status === "open" ? openTrips : [{ id: trip.id, name: trip.name }, ...openTrips];

  return (
    <>
      <PageHeader
        title={trip.name}
        subtitle={trip.startDate ? `${trip.startDate}${trip.endDate ? ` → ${trip.endDate}` : ""}` : undefined}
        back="/trips"
      />
      <Section title="Balance">
        {settlement.length === 0 ? (
          <Empty>No expenses on this trip yet. When adding an expense, pick this trip in the “Trip” field.</Empty>
        ) : (
          <div className="space-y-3">
            {settlement.map((s) => (
              <SettlementCard key={s.currency} s={s} />
            ))}
          </div>
        )}
      </Section>

      {trip.status === "settled" ? (
        <Section title="Settled">
          <div className="card space-y-2 text-sm">
            {adjustments.length > 0 && (
              <p>
                Added to the{" "}
                <Link className="underline" href={`/statements/${trip.settledInto}`}>
                  {formatMonth(trip.settledInto!)} statement
                </Link>
                .
              </p>
            )}
            {plans.length > 0 && (
              <p>
                Being paid back in <Link className="underline" href="/installments">parcelas</Link> from {formatMonth(trip.settledInto!)}.
              </p>
            )}
            <ActionButton action={reopenTrip.bind(null, trip.id)} confirm="Reopen this trip? This removes what the settlement added to statements/parcelas.">
              Reopen trip
            </ActionButton>
          </div>
        </Section>
      ) : (
        settlement.length > 0 && (
          <Section title="Settle trip">
            <SettleTripForm tripId={trip.id} nextMonth={addMonths(currentMonth(), 1)} />
          </Section>
        )
      )}

      {expenses.length > 0 && (
        <Section title={`Expenses (${expenses.length})`}>
          <ExpenseList expenses={expenses} defaultShare={settings.philipShare} trips={trips} />
        </Section>
      )}
      <div className="flex items-center justify-between">
        <Link href="/add" className="btn-secondary">+ Add expenses</Link>
        <ActionButton className="btn-danger" confirm="Delete this trip? Its expenses move back to their months." action={deleteTrip.bind(null, trip.id)}>
          Delete trip
        </ActionButton>
      </div>
    </>
  );
}
