import type { Check, Step } from "@/lib/fga/check";
import { explain, type Attempt } from "@/lib/fga/explain";
import { refText } from "@/lib/fga/model";
import { aOrAn } from "@/lib/fga/words";
import { cn } from "@/lib/utils";

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-1.5">
      {steps.map((step, index) => (
        <li
          key={index}
          className={cn(
            "grid grid-cols-[1.25rem_1fr] gap-x-2 rounded-md px-1.5 py-1",
            step.decisive && "bg-muted",
          )}
        >
          <span className="text-right text-xs leading-5 text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          <span className="min-w-0">
            <span
              className={cn(
                "font-mono text-xs leading-5 break-words",
                step.decisive && "font-semibold",
                step.decisive &&
                  (step.kind === "condition"
                    ? "text-warning"
                    : step.kind === "exclusion"
                      ? "text-destructive"
                      : "text-foreground"),
              )}
            >
              {step.text}
            </span>
            {step.note ? (
              <span className="block text-xs text-muted-foreground">{step.note}</span>
            ) : null}
            {step.decisive ? (
              <span className="block text-xs font-medium text-muted-foreground">
                ← stopped here
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Consecutive attempts down the same branch, under one heading. */
function grouped(attempts: Attempt[]): { label: string; attempts: Attempt[] }[] {
  const groups: { label: string; attempts: Attempt[] }[] = [];
  for (const attempt of attempts) {
    const last = groups.at(-1);
    if (last && last.label === attempt.label) last.attempts.push(attempt);
    else groups.push({ label: attempt.label, attempts: [attempt] });
  }
  return groups;
}

/**
 * Why the selected cell says what it says: the definition as written, then for a yes the path as numbered steps
 * (each depends on the one before), and for a no every branch the model tried and where it stopped.
 */
export function Why({ result, personName }: { result: Check | null; personName: string | null }) {
  if (!result || !personName) {
    return (
      <p className="text-sm text-muted-foreground">
        Pick an answer in the grid to see the path through the relationships that led to it.
      </p>
    );
  }

  const explanation = explain(result);
  const { relation, object } = result.question;
  const role = aOrAn(relation);
  const title =
    explanation.answer === "allowed"
      ? `Why ${personName} is ${role} of ${refText(object)}`
      : explanation.answer === "missing-context"
        ? `Why nobody can say whether ${personName} is ${role} of ${refText(object)}`
        : `Why ${personName} is not ${role} of ${refText(object)}`;

  return (
    <section aria-labelledby="why-title" className="grid gap-4">
      <h2 id="why-title" className="text-base font-semibold">
        {title}
      </h2>
      <p className="rounded-md bg-muted/60 px-3 py-2 font-mono text-xs leading-relaxed">
        <span className="text-primary">{relation}</span>: {explanation.definition}
      </p>

      {explanation.answer === "allowed" ? (
        <Steps steps={explanation.path} />
      ) : (
        <div className="grid gap-4">
          {grouped(explanation.attempts).map((group, index) => (
            <div key={`${group.label}-${index}`} className="grid gap-1.5">
              <h3 className="font-mono text-xs font-medium text-muted-foreground">{group.label}</h3>
              {group.attempts.map((attempt, at) => (
                <div key={at} className="grid gap-1.5">
                  {at > 0 ? <span className="pl-1.5 text-xs text-muted-foreground">or</span> : null}
                  <Steps steps={attempt.steps} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
