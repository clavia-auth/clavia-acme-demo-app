"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PEOPLE, REPORTS, TUPLES, WRITERS } from "@/lib/fga/scenario";
import {
  AMOUNT_MAX,
  SLIDER_MAX,
  SLIDER_STEP,
  fromForm,
  sliderPosition,
  toQuery,
  type ExplorerState,
} from "@/lib/fga/state";
import { conditionChip, euros, relationshipText } from "@/lib/fga/words";
import { cn } from "@/lib/utils";

/** A relationship that wraps where it reads naturally: after its `#` and its `@`, never inside a name. */
function Breakable({ text }: { text: string }) {
  const parts = text.split(/(?<=[#@])/);
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 ? <wbr /> : null}
        </span>
      ))}
    </>
  );
}

/** "22 on", or "21 on, team:field#manager@user:bob off": the summary says which, not just how many. */
function offSummary(off: string[]): string {
  const on = TUPLES.length - off.length;
  if (off.length === 0) return `${on} on`;
  const names = off
    .map((id) => TUPLES.find((tuple) => tuple.id === id))
    .filter((tuple) => tuple !== undefined)
    .map(relationshipText);
  const shown = names.slice(0, 3).join(", ");
  const more = names.length > 3 ? ` and ${names.length - 3} more` : "";
  return `${on} on, ${shown}${more} off`;
}

const nameOf = (id: string): string =>
  PEOPLE.find((person) => person.id === id)?.name.split(" ")[0] ?? id;

/**
 * The question: which report, at what amount, against which relationships. A plain GET form, so it works without
 * JavaScript (the page turns what it posts into the canonical URL); with it, any change applies at once and the
 * Apply button goes away.
 */
export function QuestionForm({
  state,
  threshold,
  relationshipsOpen,
  onRelationshipsToggle,
}: {
  state: ExplorerState;
  threshold: number | null;
  /** Held by the explorer, so the list stays open across the remount an applied change causes. */
  relationshipsOpen: boolean;
  onRelationshipsToggle: (open: boolean) => void;
}) {
  const router = useRouter();
  // False on the server and before hydration, true once a script runs: the Apply button is for the first case.
  const scripted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const exact = useRef<HTMLInputElement>(null);
  const [slider, setSlider] = useState(sliderPosition(state.amount));

  const apply = (form: HTMLFormElement): void => {
    const data = new FormData(form);
    const params: Record<string, string | string[]> = {};
    for (const [key, value] of data.entries()) {
      const text = String(value);
      const existing = params[key];
      params[key] =
        existing === undefined
          ? text
          : Array.isArray(existing)
            ? [...existing, text]
            : [existing, text];
    }
    const next = fromForm(params);
    if (next) router.push(`/model${toQuery(next)}`, { scroll: false });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    apply(event.currentTarget);
  };

  return (
    <form
      method="get"
      action="/model"
      onSubmit={onSubmit}
      onChange={(event) => {
        // The exact field applies on Enter, and the slider once it is let go: not on every keystroke or pixel.
        const id = (event.target as HTMLElement).id;
        if (id !== "amount-exact" && id !== "amount-slider") apply(event.currentTarget);
      }}
      className="grid gap-5"
    >
      <input type="hidden" name="form" value="1" />
      <input type="hidden" name="previous" value={state.report.id} />
      <input type="hidden" name="was" value={state.amount} />
      {state.cell ? (
        <input type="hidden" name="cell" value={`${state.cell.person}.${state.cell.relation}`} />
      ) : null}

      <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        The question
      </h2>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        <fieldset className="grid content-start gap-1.5 sm:grid-cols-2">
          <legend className="sr-only">Which report</legend>
          {REPORTS.map((report) => (
            <label
              key={report.id}
              className="flex cursor-pointer items-baseline gap-2.5 rounded-md px-2 py-1.5 text-sm has-checked:bg-accent has-checked:text-accent-foreground hover:bg-muted"
            >
              <input
                type="radio"
                name="report"
                value={report.id}
                defaultChecked={report.id === state.report.id}
                className="translate-y-0.5 accent-primary"
              />
              <span>
                {nameOf(report.employee)}&rsquo;s {euros(report.amount)} report
                <span className="text-muted-foreground">, {report.team ?? "no team"}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="text-sm">
              Amount <strong className="text-base tabular-nums">{euros(state.amount)}</strong>
            </span>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="sr-only">Exact amount</span>
              <Input
                ref={exact}
                id="amount-exact"
                type="number"
                name="amount"
                min={0}
                max={AMOUNT_MAX}
                step={1}
                defaultValue={state.amount}
                key={state.amount}
                className="h-8 w-28 text-right tabular-nums"
              />
              cents
            </label>
          </div>
          <div className="relative pt-1 pb-5">
            <input
              type="range"
              id="amount-slider"
              name="slider"
              aria-label="Amount, in euros"
              aria-valuetext={euros(slider)}
              min={0}
              max={SLIDER_MAX}
              step={SLIDER_STEP}
              value={slider}
              onChange={(event) => {
                setSlider(Number(event.target.value));
                if (exact.current) exact.current.value = event.target.value;
              }}
              onPointerUp={(event) => event.currentTarget.form && apply(event.currentTarget.form)}
              onKeyUp={(event) => event.currentTarget.form && apply(event.currentTarget.form)}
              className="w-full accent-primary"
            />
            <span
              aria-hidden
              className="absolute bottom-0 left-0 text-[0.7rem] text-muted-foreground"
            >
              {euros(0)}
            </span>
            <span
              aria-hidden
              className="absolute right-0 bottom-0 text-[0.7rem] text-muted-foreground"
            >
              {euros(SLIDER_MAX)}
            </span>
            {threshold !== null && threshold <= SLIDER_MAX ? (
              <span
                className="absolute bottom-0 -translate-x-1/2 text-[0.7rem] whitespace-nowrap text-warning"
                style={{ left: `${(threshold / SLIDER_MAX) * 100}%` }}
                aria-hidden
              >
                {euros(threshold)} ▲ finance decides from here
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Sent with the question, as the API sends the report&rsquo;s amount.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <details
          className="group min-w-0 flex-1"
          open={relationshipsOpen}
          onToggle={(event) => onRelationshipsToggle(event.currentTarget.open)}
        >
          <summary className="cursor-pointer text-sm">
            <span className="font-medium">Relationships</span>{" "}
            <span className="text-muted-foreground">{offSummary(state.off)}</span>
          </summary>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {WRITERS.map(({ writer, title }) => (
              <fieldset key={writer} className="grid content-start gap-1">
                <legend className="mb-1 text-xs font-medium text-muted-foreground">
                  Written by {title}
                </legend>
                {TUPLES.filter((tuple) => tuple.writtenBy === writer).map((tuple) => {
                  const chip = conditionChip(tuple);
                  const off = state.off.includes(tuple.id);
                  return (
                    <label
                      key={tuple.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 hover:bg-muted",
                        off && "text-muted-foreground line-through decoration-muted-foreground/60",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="on"
                        value={tuple.id}
                        aria-label={relationshipText(tuple)}
                        defaultChecked={!off}
                        className="mt-1 accent-primary"
                      />
                      <span className="min-w-0 font-mono text-[0.72rem] leading-snug">
                        <Breakable text={relationshipText(tuple)} />
                        {chip ? (
                          <span className="ml-1.5 inline-block rounded bg-warning/15 px-1 font-sans text-[0.68rem] text-warning no-underline">
                            {chip}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
        </details>
        <Button type="submit" size="sm" className={cn(scripted && "sr-only")}>
          Apply
        </Button>
      </div>
    </form>
  );
}
