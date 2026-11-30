/**
 * The model explorer's state is its URL (docs/model-explorer.md, "The URL is the state"): which report, which
 * amount, which answer is explained, and which relationships are switched off. Every beat of a demo is a link.
 *
 * The question form is a plain GET form, which posts what a form can post — a checkbox per relationship switched
 * on, the slider and the exact amount both — so the page reads that with {@link fromForm} and redirects to the
 * canonical URL {@link toQuery} writes.
 */

import { PEOPLE, REPORTS, TUPLES, reportById, type ScenarioReport } from "./scenario";

export interface Cell {
  person: string;
  relation: string;
}

export interface ExplorerState {
  report: ScenarioReport;
  /** In cents, as the API sends it. */
  amount: number;
  cell: Cell | null;
  /** The ids of the relationships switched off for the question. */
  off: string[];
}

/** €0 to €1,000 on the slider; the exact field takes up to the API's own ceiling. */
export const SLIDER_MAX = 100_000;
export const SLIDER_STEP = 1_000;
export const AMOUNT_MAX = 10_000_000;

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const all = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

function cents(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= AMOUNT_MAX ? parsed : null;
}

/** "bob.decider": a person of the cast, and a relation name (which the model may or may not have). */
function cellOf(value: string | undefined): Cell | null {
  const match = value === undefined ? null : /^([a-z]+)\.([A-Za-z_][\w-]*)$/.exec(value);
  if (!match || !PEOPLE.some((person) => person.id === match[1])) return null;
  return { person: match[1], relation: match[2] };
}

const KNOWN = new Set(TUPLES.map((tuple) => tuple.id));

/** The state a URL says, with anything it cannot use replaced by its default rather than refused. */
export function parseState(params: Params): ExplorerState {
  const report = reportById(first(params.report));
  const off = (first(params.off) ?? "")
    .split(",")
    .filter((id) => KNOWN.has(id))
    .filter((id, index, ids) => ids.indexOf(id) === index);

  return {
    report,
    amount: cents(first(params.amount)) ?? report.amount,
    cell: cellOf(first(params.cell)),
    off,
  };
}

/**
 * What the question form posted, as a state, or null when the URL did not come from the form. The slider wins when
 * it moved (`was` is the amount the page was showing); otherwise the exact field says the amount. A report that
 * changed brings its own amount, unless the amount was changed too.
 */
export function fromForm(params: Params): ExplorerState | null {
  if (first(params.form) !== "1") return null;
  const report = reportById(first(params.report));
  const was = cents(first(params.was));
  const slider = cents(first(params.slider));
  const exact = cents(first(params.amount));
  const previous = first(params.previous);

  // The slider shows the amount snapped to its steps and capped at its end, so that is what it posts when it was
  // not touched: €42 posts as €40, €1,500 as €1,000.
  const untouched = was === null ? null : sliderPosition(was);
  let amount: number;
  if (slider !== null && slider !== untouched) amount = slider;
  else if (exact !== null && exact !== was) amount = exact;
  else if (previous !== undefined && previous !== report.id) amount = report.amount;
  else amount = exact ?? was ?? report.amount;

  const on = new Set(all(params.on));
  return {
    report,
    amount,
    cell: cellOf(first(params.cell)),
    off: TUPLES.map((tuple) => tuple.id).filter((id) => !on.has(id)),
  };
}

/** Where the slider sits for an amount: on its nearest step, and never past its end. */
export function sliderPosition(amount: number): number {
  return Math.min(Math.round(amount / SLIDER_STEP) * SLIDER_STEP, SLIDER_MAX);
}

/** The canonical query for a state: what is at its default is left out. */
export function toQuery(state: ExplorerState, change: Partial<ExplorerState> = {}): string {
  const next = { ...state, ...change };
  const query = new URLSearchParams();
  if (next.report.id !== REPORTS[0].id) query.set("report", next.report.id);
  if (next.amount !== next.report.amount) query.set("amount", String(next.amount));
  if (next.cell) query.set("cell", `${next.cell.person}.${next.cell.relation}`);
  if (next.off.length > 0) query.set("off", next.off.join(","));
  const text = query.toString().replace(/%2C/g, ",");
  return text === "" ? "" : `?${text}`;
}
