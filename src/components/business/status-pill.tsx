import { cn } from "@/lib/utils";
import { STATUS_TONES } from "@/lib/business/calc";

export function StatusPill({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize",
        STATUS_TONES[status] ?? "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}
