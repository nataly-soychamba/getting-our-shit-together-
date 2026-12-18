export const CATEGORIES = [
  "Groceries",
  "Restaurants/Night out",
  "Ifood",
  "Pets",
  "Utilities",
  "Home",
  "Health",
  "Transportation",
  "Gasoline",
  "Car Maintenance",
  "Mercado Livre",
  "Subscriptions",
  "Travel",
  "Other",
] as const;

export const KINDS = [
  { value: "variable", label: "Variable" },
  { value: "fixed", label: "Fixed" },
  { value: "other", label: "Other" },
] as const;

export const CURRENCIES = ["BRL", "USD", "PEN", "EUR", "JPY"] as const;

export function formatMoney(amount: number, currency: string): string {
  const symbols: Record<string, string> = { BRL: "R$", USD: "$", PEN: "S/", EUR: "€", JPY: "¥" };
  const s = symbols[currency] ?? `${currency} `;
  const abs = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: currency === "JPY" ? 0 : 2,
    maximumFractionDigits: currency === "JPY" ? 0 : 2,
  });
  return `${amount < 0 ? "-" : ""}${s}${abs}`;
}

export const usd = (n: number) => formatMoney(n, "USD");
