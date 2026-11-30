/**
 * The relationships the explorer asks its questions against: what `make provision` writes in the API repository,
 * and what the API writes as four reports are filed (docs/model-explorer.md, "The scenario"). Ids are the cast's
 * first names, not Clavia's account ids: the page is about the model, not about who Clavia says is who.
 */

import type { Value } from "./condition";
import type { Ref, Tuple, Writer } from "./model";

import { CAST } from "@/lib/cast";

export interface Person {
  id: string;
  name: string;
  role: string;
}

export interface ScenarioReport {
  id: string;
  employee: string;
  team: string | null;
  /** In cents, as the API deals in them. */
  amount: number;
  /** What it shows, in the scenarios' own words. */
  shows: string;
}

/** The cast, by first name: `alice@acme.test` is `user:alice`. */
export const PEOPLE: Person[] = CAST.map((member) => ({
  id: member.email.split("@")[0],
  name: member.name,
  role: member.role,
}));

export const REPORTS: ScenarioReport[] = [
  {
    id: "alice-600",
    employee: "alice",
    team: "field",
    amount: 60_000,
    shows: "Bob and Carol both decide it, by two different paths",
  },
  {
    id: "alice-42",
    employee: "alice",
    team: "field",
    amount: 4_200,
    shows: "Carol is below the threshold; Bob is not",
  },
  {
    id: "dave-120",
    employee: "dave",
    team: "back-office",
    amount: 12_000,
    shows: "a team with no manager, so only Charlie decides it",
  },
  {
    id: "bob-80",
    employee: "bob",
    team: "field",
    amount: 8_000,
    shows: "Bob manages the team and is still excluded",
  },
];

export const DEFAULT_REPORT = "alice-600";

/** The object type the questions are about, and the user type the cast are. */
export const OBJECT_TYPE = "report";
export const USER_TYPE = "user";

const ref = (type: string, id: string, relation?: string): Ref =>
  relation ? { type, id, relation } : { type, id };

/** `role:finance#member` → `role-finance-member`: stable, and safe in a URL. */
function idOf(object: Ref, relation: string, user: Ref): string {
  return [object.type, object.id, relation, user.type, user.id, user.relation]
    .filter(Boolean)
    .join("-")
    .replace(/[^a-z0-9-]/gi, "-")
    .toLowerCase();
}

function tuple(
  object: Ref,
  relation: string,
  user: Ref,
  writtenBy: Writer,
  extra: { condition?: { name: string; context: Record<string, Value> }; note?: string } = {},
): Tuple {
  return { id: idOf(object, relation, user), object, relation, user, writtenBy, ...extra };
}

function nameOf(id: string): string {
  return PEOPLE.find((person) => person.id === id)?.name.split(" ")[0] ?? id;
}

const ACME = ref("company", "acme");

/** Every relationship of the scenario, in the order the page lists them: Clavia's, acme:provision's, the API's. */
export const TUPLES: Tuple[] = [
  tuple(ref("role", "finance"), "member", ref("user", "carol"), "clavia"),
  tuple(ref("role", "admin"), "member", ref("user", "charlie"), "clavia"),

  tuple(ACME, "auditor", ref("role", "finance", "member"), "provision"),
  tuple(ACME, "auditor", ref("role", "admin", "member"), "provision"),
  tuple(ACME, "approver", ref("role", "finance", "member"), "provision", {
    condition: { name: "large_amount", context: { threshold: 50_000 } },
  }),
  tuple(ACME, "approver", ref("role", "admin", "member"), "provision", {
    condition: { name: "large_amount", context: { threshold: 0 } },
  }),
  tuple(ref("team", "field"), "member", ref("user", "alice"), "provision"),
  tuple(ref("team", "field"), "member", ref("user", "bob"), "provision"),
  tuple(ref("team", "field"), "manager", ref("user", "bob"), "provision"),
  tuple(ref("team", "back-office"), "member", ref("user", "dave"), "provision"),

  ...REPORTS.flatMap((report) => {
    const object = ref("report", report.id);
    const note = `when ${nameOf(report.employee)} filed it`;
    return [
      tuple(object, "employee", ref("user", report.employee), "api", { note }),
      tuple(object, "company", ACME, "api", { note }),
      ...(report.team
        ? [tuple(object, "owner_team", ref("team", report.team), "api", { note })]
        : []),
    ];
  }),
];

export const WRITERS: { writer: Writer; title: string }[] = [
  { writer: "clavia", title: "Clavia" },
  { writer: "provision", title: "acme:provision" },
  { writer: "api", title: "The API" },
];

/**
 * The amount from which finance decides: the threshold the finance approver relationship carries, read from the
 * relationships rather than written twice (docs/model-explorer.md, open question 2). Null when it is switched off.
 */
export function financeThreshold(tuples: readonly Tuple[]): number | null {
  const approver = tuples.find(
    (candidate) =>
      candidate.object.type === "company" &&
      candidate.relation === "approver" &&
      candidate.user.type === "role" &&
      candidate.user.id === "finance",
  );
  const threshold = approver?.condition?.context.threshold;
  return typeof threshold === "number" ? threshold : null;
}

export function reportById(id: string | undefined): ScenarioReport {
  return (
    REPORTS.find((report) => report.id === id) ??
    (REPORTS.find((r) => r.id === DEFAULT_REPORT) as ScenarioReport)
  );
}
