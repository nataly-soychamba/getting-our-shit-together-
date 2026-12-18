import { redirect } from "next/navigation";
import { connection } from "next/server";
import { currentMonth } from "@/lib/months";

// Only redirects to the current month, so blocking is fine.
export const instant = false;

export default async function MonthsIndex() {
  await connection();
  redirect(`/months/${currentMonth()}`);
}
