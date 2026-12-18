"use client";

export function splitOptions(defaultShare: number) {
  const p = Math.round(defaultShare * 100);
  const opts = [
    { value: defaultShare, label: `${p}/${100 - p}` },
    { value: 0.5, label: "50/50" },
    { value: 1, label: "All Philip's" },
    { value: 0, label: "All Nataly's" },
  ];
  return opts.filter((o, i) => opts.findIndex((x) => x.value === o.value) === i);
}

export function SplitPicker({
  value,
  onChange,
  defaultShare,
}: {
  value: number;
  onChange: (v: number) => void;
  defaultShare: number;
}) {
  const options = splitOptions(defaultShare);
  const custom = !options.some((o) => Math.abs(o.value - value) < 0.00001);
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.label} active={Math.abs(o.value - value) < 0.00001} onClick={() => onChange(o.value)}>
          {o.label}
        </Chip>
      ))}
      {custom && <Chip active>{Math.round(value * 100)}/{100 - Math.round(value * 100)}</Chip>}
    </div>
  );
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
        active ? "border-brand-600 bg-brand-600 text-white" : "border-stone-300 bg-white text-stone-700"
      }`}
    >
      {children}
    </button>
  );
}

export function PersonPicker({ value, onChange }: { value: "Philip" | "Nataly"; onChange: (v: "Philip" | "Nataly") => void }) {
  return (
    <div className="flex gap-1.5">
      {(["Philip", "Nataly"] as const).map((p) => (
        <Chip key={p} active={value === p} onClick={() => onChange(p)}>
          {p}
        </Chip>
      ))}
    </div>
  );
}
