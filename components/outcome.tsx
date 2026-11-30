import { CircleAlert, CircleCheck } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { type Attempt, DONE, refusalMessage } from "@/lib/api";

/**
 * What the last action did, from the page's query: `?done=<what>` when the API did it, `?error=<status>&on=<attempt>`
 * when it refused. Nothing when neither is there.
 */
export function Outcome({ done, error, on }: { done?: string; error?: string; on?: string }) {
  return (
    <>
      {done && DONE[done] ? (
        <Alert role="status" className="mb-6 border-success/30 text-success">
          <CircleCheck aria-hidden />
          <AlertDescription className="text-success">{DONE[done]}</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Refusal message={refusalMessage(Number(error), on as Attempt | undefined)} />
      ) : null}
    </>
  );
}

export function Refusal({ message }: { message: string }) {
  return (
    <Alert variant="destructive" className="mb-6 border-destructive/30">
      <CircleAlert aria-hidden />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
