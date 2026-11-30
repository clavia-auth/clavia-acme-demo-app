"use client";

import { Download } from "lucide-react";
import { useMemo, useState } from "react";

import { AnswersGrid, Legend } from "./answers-grid";
import { Graph } from "./graph";
import { QuestionForm } from "./question-form";
import { Source } from "./source";
import { Why } from "./why";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { check, type Check } from "@/lib/fga/check";
import { columnsOf } from "@/lib/fga/columns";
import { layout, routeOf } from "@/lib/fga/graph";
import type { Model } from "@/lib/fga/model";
import { parse, ParseError } from "@/lib/fga/parse";
import { OBJECT_TYPE, PEOPLE, TUPLES, USER_TYPE, financeThreshold } from "@/lib/fga/scenario";
import { toQuery, type ExplorerState } from "@/lib/fga/state";

/**
 * The model explorer: the question, the answers, and the model (docs/model-explorer.md). A client component so an
 * edited model can be asked in the browser; the page still renders it on the server first, so it reads and works
 * with no script, every control a plain GET form and every state a URL.
 */
export function Explorer({ source, state }: { source: string; state: ExplorerState }) {
  const parsed = useMemo((): { model: Model } | { error: ParseError } => {
    try {
      return { model: parse(source) };
    } catch (error) {
      if (error instanceof ParseError) return { error };
      throw error;
    }
  }, [source]);

  const tuples = useMemo(
    () => TUPLES.filter((tuple) => !state.off.includes(tuple.id)),
    [state.off],
  );
  const threshold = financeThreshold(tuples);

  const model = "model" in parsed ? parsed.model : null;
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

  const selected = state.cell
    ? (checks.get(`${state.cell.person}.${state.cell.relation}`) ?? null)
    : null;
  const route = selected && graph ? routeOf(selected, graph.edges) : null;
  const selectedName = state.cell
    ? (PEOPLE.find((person) => person.id === state.cell?.person)?.name.split(" ")[0] ?? null)
    : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]">
      {/* Keyed on the question, so every field starts again from the URL after a navigation. */}
      <QuestionForm
        key={`${state.report.id}:${state.amount}:${state.off.join(",")}`}
        state={state}
        threshold={threshold}
      />

      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Answers</CardTitle>
            <CardDescription>
              For report:{state.report.id}, {state.report.shows}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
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
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Why result={selected} personName={selectedName} />
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0 content-start lg:col-span-2 xl:col-span-1">
        <CardHeader>
          <CardTitle>The model</CardTitle>
          <CardDescription>acme.fga, as the API serves it.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
          {graph ? (
            <Graph graph={graph} route={route} hovered={hovered} onHover={setHovered} />
          ) : null}
          <details className="group">
            <summary className="cursor-pointer text-sm font-medium">Source</summary>
            <div className="mt-3">
              <Source source={source} model={model} hovered={hovered} onHover={setHovered} />
            </div>
          </details>
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              {/* A route handler, so a plain link: the file the question on the page makes. */}
              <a href={`/model/acme.fga.yaml${toQuery(state)}`} download="acme.fga.yaml">
                <Download aria-hidden />
                Download test
              </a>
            </Button>
            <span className="text-xs text-muted-foreground">
              For <code className="font-mono">fga model test</code>, beside acme.fga in the API.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
