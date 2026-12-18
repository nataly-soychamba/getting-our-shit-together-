import Link from "next/link";
import { PageHeader } from "@/components/ui";

const links = [
  { href: "/statements", title: "Statements", text: "Each month's total in USD, settle with the Wise rate" },
  { href: "/payments", title: "Payments", text: "Record transfers, see the running balance" },
  { href: "/trips", title: "Trips", text: "Keep trip expenses together and settle them" },
  { href: "/settings", title: "Settings", text: "66/34 split, fixed expenses, opening balance" },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="card block">
              <span className="block font-semibold">{l.title}</span>
              <span className="text-sm text-stone-500">{l.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
