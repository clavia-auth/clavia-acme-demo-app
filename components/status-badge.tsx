import { Badge } from "@/components/ui/badge";
import type { ReportStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

/** A status has no colour of its own until somebody has decided: then green for approved, red for rejected. */
const LOOK: Record<ReportStatus, string> = {
  draft: "border-border bg-transparent text-muted-foreground",
  submitted: "bg-primary/10 text-primary",
  approved: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("capitalize", LOOK[status], className)}>
      {status}
    </Badge>
  );
}
