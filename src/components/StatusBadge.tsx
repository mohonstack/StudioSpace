type StatusBadgeProps = {
  status?: string | null;
  className?: string;
};

const statusStyles: Record<string, string> = {
  pending: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  confirmed: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  completed: "border-sky-400/25 bg-sky-400/10 text-sky-300",
  cancelled: "border-zinc-500/25 bg-zinc-500/10 text-zinc-400",
  canceled: "border-zinc-500/25 bg-zinc-500/10 text-zinc-400",
  published: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  active: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  draft: "border-zinc-500/25 bg-zinc-500/10 text-zinc-400",
  rejected: "border-rose-400/25 bg-rose-400/10 text-rose-300",
  inactive: "border-zinc-500/25 bg-zinc-500/10 text-zinc-400",
};

export default function StatusBadge({ status = "Pending", className = "" }: StatusBadgeProps) {
  const label = status?.trim() || "Pending";
  const style = statusStyles[label.toLowerCase()] || statusStyles.pending;

  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${style} ${className}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}
