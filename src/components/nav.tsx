"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const items = [
  { href: "/", label: "Home", icon: "M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { href: "/months", label: "Months", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/add", label: "Add", icon: "M12 5v14M5 12h14", primary: true },
  { href: "/installments", label: "Parcelas", icon: "M4 7h16v10H4zM4 11h16" },
  { href: "/more", label: "More", icon: "M5 12h.01M12 12h.01M19 12h.01" },
];

const morePaths = ["/more", "/trips", "/payments", "/settings", "/statements"];

export function Nav() {
  // The active tab depends on the URL, which is only known at request time.
  return (
    <Suspense fallback={<NavBar pathname={null} />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <NavBar pathname={usePathname()} />;
}

function NavBar({ pathname }: { pathname: string | null }) {
  const isActive = (href: string) =>
    pathname !== null &&
    (href === "/"
      ? pathname === "/"
      : href === "/more"
        ? morePaths.some((p) => pathname.startsWith(p))
        : pathname.startsWith(href));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-xl items-end justify-around px-2 pt-1.5 pb-1">
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
                  active ? "text-brand-700" : "text-stone-500"
                }`}
              >
                <span
                  className={
                    item.primary
                      ? "-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg"
                      : ""
                  }
                >
                  <svg viewBox="0 0 24 24" className={item.primary ? "h-6 w-6" : "h-5 w-5"} fill="none" stroke="currentColor" strokeWidth={item.primary ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={item.icon} />
                  </svg>
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
