import { cn } from "@/lib/utils";

/**
 * The rubber stamp a decided report gets: the one bold thing on the page, and only once somebody has decided.
 * Double-ruled, uppercase, a little askew, in the decision's own colour — green for approved, red for rejected.
 */
export function Stamp({
  status,
  className,
}: {
  status: "approved" | "rejected";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block -rotate-2 rounded-[2px] border-2 border-current px-4 py-1.5 text-[0.95rem] font-bold tracking-[0.14em] uppercase outline outline-1 outline-offset-2 outline-current select-none",
        status === "approved" ? "text-success" : "text-destructive",
        className,
      )}
    >
      {status}
    </span>
  );
}
