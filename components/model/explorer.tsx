"use client";

import { Download, Pencil, RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { AnswersGrid, Legend } from "./answers-grid";
import { Graph } from "./graph";
import { QuestionForm } from "./question-form";
import { Source } from "./source";
import { Why } from "./why";

import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { check, type Check } from "@/lib/fga/check";
import { columnsOf } from "@/lib/fga/columns";
import { readEdit, readEditOnServer, subscribe, writeEdit } from "@/lib/fga/edit-store";
import { layout, routeOf } from "@/lib/fga/graph";
import type { Model } from "@/lib/fga/model";
import { parse, ParseError } from "@/lib/fga/parse";
import { OBJECT_TYPE, PEOPLE, TUPLES, USER_TYPE, financeThreshold } from "@/lib/fga/scenario";
import { toQuery, type ExplorerState } from "@/lib/fga/state";
import { testFile } from "@/lib/fga/test-file";

type Parsed = { model: Model } | { error: ParseError };

function tryParse(text: string): Parsed {
  try {
    return { model: parse(text) };
  } catch (error) {
    if (error instanceof ParseError) return { error };
    throw error;
  }
}

const noSubscription = () => () => {};
const NOTHING: ReadonlySet<string> = new Set();

/**
 * The model explorer: the question, the answers, and the model (docs/model-explorer.md). A client component so an
 * edited model can be asked in the browser; the page still renders it on the server first, so it reads and works
 * with no script, every control a plain GET form and every state a URL.
 *
 * Editing is the one part that needs a script. The edit lives in this tab's sessionStorage and nowhere else, the
 * grid and the diagram follow it as it parses, and a text that does not parse leaves them on the last one that did.
 */
export function Explorer({ source, state }: { source: string; state: ExplorerState }) {
  const scripted = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const draft = useSyncExternalStore(subscribe, readEdit, readEditOnServer);
  const [editing, setEditing] = useState(false);

  const text = draft ?? source;
  const attempt = useMemo(() => tryParse(text), [text]);

  // The last text that parsed, which the grid and the diagram keep showing while the editor holds one that does not.
  const [lastGood, setLastGood] = useState(source);
  if ("model" in attempt && lastGood !== text) setLastGood(text);
  const goodText = "model" in attempt ? text : lastGood;
  const parsed = useMemo(() => tryParse(goodText), [goodText]);
  const model = "model" in parsed ? parsed.model : null;
  const brokenEdit = "error" in attempt && "model" in parsed ? attempt.error : null;

  const tuples = useMemo(
    () => TUPLES.filter((tuple) => !state.off.includes(tuple.id)),
    [state.off],
  );
  const threshold = financeThreshold(tuples);

  const columns = useMemo(() => (model ? columnsOf(model) : []), [model]);
  const checks = useMemo(() => {
    const results = new Map<string, Check>();
    if (!model) return results;
    for (const person of PEOPLE) {
      for (const column of columns) {
        results.set(
          `${person.id}.${column.relation}`,
          check(model, tuples, {
            object: { type: OBJECT_TYPE, id: state.report.id },
            relation: column.relation,
            user: { type: USER_TYPE, id: person.id },
            context: { amount: state.amount },
          }),
        );
      }
    }
    return results;
  }, [model, columns, tuples, state.report.id, state.amount]);

  const graph = useMemo(() => (model ? layout(model) : null), [model]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [relationshipsOpen, setRelationshipsOpen] = useState(false);

  // The source's disclosure is open as the server renders it, which is what lg and up want. Below lg it starts
  // closed (the graph comes first there); from xl it is no disclosure at all, so it is always open.
  const sourcePanel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const panel = sourcePanel.current;
    if (!panel) return;
    const narrow = window.matchMedia("(width < 64rem)");
    const wide = window.matchMedia("(width >= 80rem)");
    if (narrow.matches) panel.open = false;
    const reopen = (): void => {
      if (wide.matches) panel.open = true;
    };
    wide.addEventListener("change", reopen);
    return () => wide.removeEventListener("change", reopen);
  }, []);

  const selected = state.cell
    ? (checks.get(`${state.cell.person}.${state.cell.relation}`) ?? null)
    : null;
  const route = selected && graph ? routeOf(selected, graph.edges) : null;
  const selectedName = state.cell
    ? (PEOPLE.find((person) => person.id === state.cell?.person)?.name.split(" ")[0] ?? null)
    : null;

  const edited = draft !== null;
  // An edited model's test file is made here, from the same function as the API's: the server only knows the
  // model the API ships.
  const editedDownloads = useMemo(() => {
    if (!edited || !model) return null;
    const yaml = testFile(
      model,
      tuples,
      state,
      PEOPLE,
      columns.map((column) => column.relation),
    );
    return {
      test: `data:application/yaml;charset=utf-8,${encodeURIComponent(yaml)}`,
      model: `data:text/plain;charset=utf-8,${encodeURIComponent(goodText)}`,
    };
  }, [edited, model, tuples, state, columns, goodText]);

  const downloads = editedDownloads ? (
    <>
      <Button asChild variant="ghost" size="sm">
        <a href={editedDownloads.model} download="acme.fga">
          Download the edited acme.fga
        </a>
      </Button>
      <Button asChild variant="outline" size="sm">
        <a href={editedDownloads.test} download="acme.fga.yaml">
          <Download aria-hidden />
          Download test
        </a>
      </Button>
    </>
  ) : (
    <Button asChild variant="outline" size="sm">
      {/* A route handler, so a plain link: the test file the question on the page makes. */}
      <a href={`/model/acme.fga.yaml${toQuery(state)}`} download="acme.fga.yaml">
        <Download aria-hidden />
        Download test
      </a>
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Model explorer"
        description="What acme.fga answers for each person, and why. A sandbox: nothing here changes what is in force."
        action={downloads}
      />

      {edited ? (
        <Alert className="mb-6 border-warning/40 text-warning">
          <TriangleAlert aria-hidden />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-warning">
            <span>
              <strong>Edited here, not in force.</strong> The answers are this tab&rsquo;s edit of
              acme.fga; what the API decides with is unchanged.
              {brokenEdit ? (
                <span className="block">
                  Showing the last version that parsed ({brokenEdit.where()}).
                </span>
              ) : null}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                writeEdit(null);
                setEditing(false);
              }}
            >
              <RotateCcw aria-hidden />
              Reset
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* The question across the whole width, first: what is asked comes before what is answered. */}
      <Card className="mb-6">
        <CardContent>
          {/* Keyed on the question, so every field starts again from the URL after a navigation. */}
          <QuestionForm
            key={`${state.report.id}:${state.amount}:${state.off.join(",")}`}
            state={state}
            threshold={threshold}
            relationshipsOpen={relationshipsOpen}
            onRelationshipsToggle={setRelationshipsOpen}
          />
        </CardContent>
      </Card>

      {/* Then two halves: the model on the left, the answers and why on the right. Narrower, the answers come
          first: a graph of five types does not read at phone width. */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card className="order-last min-w-0 lg:order-first">
          <CardHeader>
            <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              The model
            </CardTitle>
            <CardDescription>
              {edited ? "acme.fga, as edited in this tab." : "acme.fga, as the API serves it."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            {graph ? (
              <Graph graph={graph} route={route} hovered={hovered} onHover={setHovered} />
            ) : (
              <p className="text-sm text-destructive">
                The model does not parse ({"error" in parsed ? parsed.error.where() : ""}).
              </p>
            )}

            {/* Beside the graph and as tall as it from xl; under it, in a disclosure, below. */}
            <details ref={sourcePanel} open className="group relative min-w-0 xl:min-h-80">
              <summary className="cursor-pointer text-sm font-medium xl:hidden">Source</summary>
              <div className="mt-3 flex flex-col gap-2 xl:absolute xl:inset-0 xl:mt-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium">acme.fga</span>
                  {/* Without a script there is nothing to edit with, so the button is not offered. */}
                  {scripted ? (
                    editing ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setEditing(false)}
                      >
                        Done
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setEditing(true)}
                      >
                        <Pencil aria-hidden />
                        Edit
                      </Button>
                    )
                  ) : null}
                </div>
                {editing ? (
                  <>
                    <label htmlFor="model-editor" className="sr-only">
                      acme.fga, being edited
                    </label>
                    <textarea
                      id="model-editor"
                      value={text}
                      onChange={(event) =>
                        writeEdit(event.target.value === source ? null : event.target.value)
                      }
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      wrap="off"
                      aria-invalid={"error" in attempt}
                      aria-describedby="model-editor-status"
                      className="min-h-80 w-full flex-1 resize-y rounded-md border border-input bg-muted/40 p-3 font-mono text-[0.7rem] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive xl:min-h-0 xl:resize-none"
                    />
                    <p
                      id="model-editor-status"
                      role="status"
                      className={
                        "error" in attempt
                          ? "text-xs text-destructive"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {"error" in attempt
                        ? `Line ${attempt.error.line}, column ${attempt.error.column}: ${attempt.error.message}.`
                        : "Parses. The grid and the diagram follow as you type."}
                    </p>
                  </>
                ) : (
                  <Source
                    source={text}
                    model={"model" in attempt ? attempt.model : model}
                    hovered={hovered}
                    onHover={setHovered}
                    marked={route?.relations ?? NOTHING}
                    className="max-h-[32rem] xl:max-h-none xl:min-h-0 xl:flex-1"
                  />
                )}
              </div>
            </details>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="grid gap-6">
            <section aria-labelledby="answers-title" className="grid gap-3">
              <div>
                <h2
                  id="answers-title"
                  className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  Answers
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  For report:{state.report.id}, {state.report.shows}.
                </p>
              </div>
              {model ? (
                <>
                  <AnswersGrid state={state} people={PEOPLE} columns={columns} checks={checks} />
                  <Legend />
                </>
              ) : (
                <p className="text-sm text-destructive">
                  The model does not parse ({"error" in parsed ? parsed.error.where() : ""}).
                </p>
              )}
            </section>
            <Separator />
            <Why result={selected} personName={selectedName} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
