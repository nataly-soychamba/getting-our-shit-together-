import { describe, expect, it } from "vitest";
import {
  buildStatement,
  installmentFor,
  runningBalance,
  settleExpenses,
  type ExpenseLike,
  type PlanLike,
} from "./ledger";
import { addMonths, monthDiff, monthRange } from "./months";

// Sample numbers only. A second test file with our real spreadsheet data is kept out of git.
const P = 0.6;
const e = (amount: number, paidBy: "Philip" | "Nataly", currency = "BRL", philipShare = P): ExpenseLike => ({
  amount,
  paidBy,
  currency,
  philipShare,
});

const sampleMonth: ExpenseLike[] = [e(1000, "Philip"), e(250, "Philip"), e(400, "Nataly"), e(100, "Nataly")];

const plans: PlanLike[] = [
  { id: 1, name: "Loan", currency: "USD", monthlyAmount: 500, installments: 10, startMonth: "2026-06", paidBy: "Philip", philipShare: P },
  { id: 2, name: "Phone", currency: "USD", monthlyAmount: 50, installments: 12, startMonth: "2026-01", paidBy: "Philip", philipShare: 0 },
  { id: 3, name: "Trip", currency: "USD", monthlyAmount: 300, installments: 6, startMonth: "2026-10", paidBy: "Philip", philipShare: 0.5 },
  { id: 4, name: "Course", currency: "USD", monthlyAmount: 100, installments: 6, startMonth: "2026-11", paidBy: "Nataly", philipShare: P },
  { id: 5, name: "Apartment", currency: "BRL", monthlyAmount: 1000, installments: 6, startMonth: "2026-07", paidBy: "Philip", philipShare: P },
];

describe("months", () => {
  it("adds and diffs months across years", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(monthDiff("2026-11", "2027-04")).toBe(5);
    expect(monthRange("2026-11", "2027-01")).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});

describe("settleExpenses", () => {
  it("computes paid, share and net like the spreadsheet settlement box", () => {
    const [brl] = settleExpenses(sampleMonth);
    expect(brl.total).toBe(1750);
    expect(brl.philip).toEqual({ paid: 1250, share: 1050, net: 200 });
    expect(brl.nataly).toEqual({ paid: 500, share: 700, net: -200 });
    expect(brl.natalyOwes).toBe(200);
  });

  it("settles each currency separately and handles Philip owing", () => {
    const result = settleExpenses([e(100, "Nataly", "USD"), e(50, "Philip", "BRL", 0.5)]);
    expect(result.map((r) => r.currency)).toEqual(["BRL", "USD"]);
    expect(result[0].natalyOwes).toBe(25);
    expect(result[1].natalyOwes).toBe(-60);
  });
});

describe("installmentFor", () => {
  it("charges only inside the plan window", () => {
    const course = plans[3];
    expect(installmentFor(course, "2026-10")).toBeNull();
    expect(installmentFor(course, "2026-12")).toEqual({ index: 2, amount: 100, natalyOwes: -60 });
    expect(installmentFor(course, "2027-04")?.index).toBe(6);
    expect(installmentFor(course, "2027-05")).toBeNull();
  });

  it("handles 50/50 and 'all the other person's' splits", () => {
    expect(installmentFor(plans[2], "2026-12")?.natalyOwes).toBe(150);
    expect(installmentFor(plans[1], "2026-12")?.natalyOwes).toBe(50);
  });
});

describe("buildStatement", () => {
  it("adds installments, last month's settlement and adjustments, then converts", () => {
    const s = buildStatement({
      month: "2026-12",
      plans,
      previousMonthExpenses: [...sampleMonth, e(80, "Philip", "USD")],
      adjustments: [],
      fxRates: {},
    });
    // USD: loan 200 + phone 50 + trip 150 + course -60 + settlement 32
    expect(s.byCurrency.USD).toBe(372);
    // BRL: settlement 200 + apartment 400
    expect(s.byCurrency.BRL).toBe(600);
    expect(s.missingRates).toEqual(["BRL"]);
    expect(s.totalUsd).toBeNull();

    const withRate = buildStatement({
      month: "2026-12",
      plans,
      previousMonthExpenses: sampleMonth,
      adjustments: [{ description: "Tickets", currency: "USD", natalyOwes: -10 }],
      fxRates: { BRL: 0.2 },
    });
    // USD 340 - 10 + BRL 600 * 0.2
    expect(withRate.totalUsd).toBe(450);
  });
});

describe("runningBalance", () => {
  it("adds statements and subtracts payments by direction", () => {
    expect(
      runningBalance(100, [50, -20], [
        { fromPerson: "Nataly", amountUsd: 100 },
        { fromPerson: "Philip", amountUsd: 5 },
      ]),
    ).toBe(35);
  });
});
