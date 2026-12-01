# The model explorer

A page that shows the authorization model at work: pick a person, a report and an amount, and see what the model
answers for `writer`, `viewer` and `decider`, with the path through the relationships that led to each answer. The
model is `resources/authorization/acme.fga` in clavia-acme-demo-api. This page explains it. It never changes what is
in force.

The scenarios in [scenarios.md](scenarios.md) show a refusal. This page shows why the model gives that answer, before
anybody signs in.

## Who it is for

- **The presenter**, who wants to show "Bob may approve Alice's report but not Dave's" in one view, then drag the
  amount past €500 and show Carol becoming a decider.
- **A developer changing the model**, who wants to try a relation before provisioning it, and leave with a test file
  that `fga model test` runs.

## Where it lives

| What               | Where                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| Route              | `/model`, public: a sandbox needs no session and no token                                               |
| Masthead           | A **Model** link beside **Reports**, shown signed in or not                                             |
| Front page         | One line under the cast: "See what the model answers for each of them"                                  |
| Evaluator          | `lib/fga/`: parser, checker, trace. Pure TypeScript, no I/O, unit-tested                                |
| Model and scenario | The API's own model, `GET /v1/authorization-model` (see [Decisions](#decisions)); `lib/fga/scenario.ts` |
| Test file export   | `app/model/acme.fga.yaml/route.ts`, a `GET` that answers the file as a download                         |

It follows [design.md](design.md): server-rendered, and every control is a plain `GET` form, so the page works
without JavaScript and every state has a URL. Editing the model text is the one part that needs a script, and it
is an enhancement (see [Editing the model](#editing-the-model)).

## The URL is the state

```
/model?report=alice-600&amount=60000&cell=carol.decider
```

| Parameter | Meaning                                                            | Default                 |
| --------- | ------------------------------------------------------------------ | ----------------------- |
| `report`  | Which report of the scenario                                       | `alice-600`             |
| `amount`  | The request's `amount`, in cents, the same unit as the API         | The report's own amount |
| `cell`    | The answer whose path is shown, as `<person>.<relation>`           | None: the grid alone    |
| `off`     | Relationships switched off, as a comma-separated list of their ids | None                    |

A presenter can bookmark each beat of the demo: `?report=dave-120&cell=bob.viewer` is scenario 14 in one link.

## Layout

Three rows, each across the whole width: the question, the model, and the answers. The question comes first: the
report, the amount and the relationships. The model follows, its graph and its source side by side. The answers
and why sit under it, side by side, so `acme.fga` and what it answers are read top to bottom.

This page is wider than the others: it uses the whole width up to `max-w-screen-2xl`, where the rest of the app
keeps to the masthead's `max-w-5xl`.

```
┌ Masthead ────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Model explorer                                                                                [Download test]    │
│ What acme.fga answers for each person, and why.                                                                  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ THE QUESTION                                                                                                     │
│ (•) Alice €600 field      ( ) Alice €42 field          Amount €600                            [ 60000 ] cents    │
│ ( ) Dave €120 back-office ( ) Bob €80 field            ●━━━━━━━━━━━━━━━━━━━━━━━━━━○──────────────────────────    │
│                                                        €0             €500 ▲ finance                  €1,000     │
│ ▸ Relationships  21 on, team:field#manager@user:bob off                                                [Apply]   │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ THE MODEL                                                    │ acme.fga                                   [Edit] │
│              ┌ report ─────────────────┐                     │ type report                                       │
│              │ owner_team ━━━━━━━━━━━━━┿━┓                   │   relations                                       │
│              │ decider ━━━━━━━━━━━━━━━━┿━┫                   │ ▌   define owner_team: [team]                     │
│              └─────────────────────────┘ ┃                   │ ▌   define decider: (approver from company or     │
│              ┌ company ───────┐  ┌ team ─┸─┐                 │ ▌     manager from owner_team) but not employee   │
│              │ approver       │  │ manager ┃                 │     …                                             │
│              └──────┬─────────┘  └────┰────┘                 │                                                   │
│              ┌ user ┴─────────────────┸┐                     │                                                   │
│              └─────────────────────────┘                     │                                                   │
│ ━ the path of the selected answer                            │                                                   │
├──────────────────────────────────────────────────────────────┴───────────────────────────────────────────────────┤
│ ANSWERS            writer    viewer    decider               │ WHY BOB IS A DECIDER                              │
│ Alice                ✓         ✓         ✗                   │ decider: (approver from company or manager from   │
│ Dave                 ✗         ✗         ✗                   │   owner_team) but not employee                    │
│ Bob                  ✗         ✓        [✓]                  │ 1 report:alice-600#owner_team → team:field        │
│ Carol                ✗         ✓         ✓                   │ 2 team:field#manager → user:bob                   │
│ Charlie              ✗         ✓         ✓                   │ 3 but not employee: Alice filed it, not Bob       │
└──────────────────────────────────────────────────────────────┴───────────────────────────────────────────────────┘
```

| Width              | The question                                    | The model                                                                                                       | The answers and why        |
| ------------------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------- |
| From `lg` (1024px) | Reports and amount side by side                 | The graph and the source side by side, the graph about three fifths: laid out for that width, at its drawn size | Side by side               |
| Below `lg`         | One column; the relationships one group per row | The graph, scrolling sideways in its own box, then the source in a closed disclosure                            | One column, why under them |

### 1. The model

**The graph.** SVG, one box per type, each listing its relations. It is laid out for the width it has and shown at
the size it is drawn: a wider column spreads each layer's boxes further apart, so the arrows between them can be told
apart, rather than drawing bigger boxes. The server draws it for a typical width, and the browser measures its column
and draws it again. Layers run from `report` at the
top to `user` at the bottom, worked out from the model rather than fixed, so a type added to the model finds its
place.

| Edge            | Drawn as                                                                           | From the model                    |
| --------------- | ---------------------------------------------------------------------------------- | --------------------------------- |
| Direct          | Solid line from the relation to the type it accepts, labelled with the restriction | `define employee: [user]`         |
| Userset         | Solid line to the relation it names, `#member` on the label                        | `[role#member]`                   |
| Conditional     | Solid line with the condition's name as a chip                                     | `[role#member with large_amount]` |
| From (tupleset) | Dashed line through the tupleset relation, labelled `from`                         | `manager from owner_team`         |
| Computed        | A short arrow inside the box, from one relation to another                         | `writer: employee`                |
| Exclusion       | A red line ending in a bar                                                         | `but not employee`                |

With a cell selected, the graph draws the path from **Why** in the primary blue, and everything else fades to
40%. This is the page's bold element, as the stamp is on a report: one coloured route through a grey diagram.
Nothing else on the page uses the primary colour, except Apply.

**The source**, beside the graph, is the `.fga` text, syntax-highlighted on the server: keywords, type names,
relation names and conditions in four tones from the theme. It is as tall as the graph and scrolls on its own. Long
lines scroll sideways; they never wrap, so the text stays as it is in the file.

- With a cell selected, the `define` lines the path went through get a bar in the primary blue in the margin, and
  the source scrolls to the first of them.
- Each relation in the graph links to its `define` line (`#define-report-decider`), so a click shows the definition
  without JavaScript. With JavaScript, hovering either one highlights the other.
- **Edit**, at the top of the source, turns it into an editor (see [Editing the model](#editing-the-model)).

**Download test** sits in the page header, as it is about the whole page: a link to `/model/acme.fga.yaml` with
the same query string. See [The test file](#the-test-file).

### 2. The question

Across the whole width, above the model and the answers. Opened, the relationships list their three writers'
groups side by side.

- **Report**: radio buttons for the scenario's reports, two to a row, each showing whose it is, its amount and its
  team, so the choice reads as a sentence: "Alice's €600 report, field".
- **Amount**: a range from €0 to €1,000 in €10 steps, with a tick at **€500** labelled "finance decides from here",
  the threshold the scenario's approver relationship carries. Next to it, a number field for exact cents. The
  amount is sent with the check and is not stored on the report. A note says so: "Sent with the question, as the
  API sends the report's amount."
- **Relationships**: a `<details>` disclosure, closed by default, that says how many are switched on. Open, it
  lists every relationship of the scenario, grouped as the API's configuration doc groups them, by who writes
  them: **Clavia** (role membership), **acme:provision** (company and teams), **the API** (the report's own).
  Each has a checkbox to switch it off for the question. Relationship text is set in Geist Mono, as
  `object#relation@user`, with a condition shown as a chip after it: `large_amount · threshold 50000`. When any
  relationship is off, the summary says which: "13 on, `team:field#manager@user:bob` off".
- **Apply** submits the form. With JavaScript, any change submits it, and the button is hidden.

### 3. The answers

A grid: the cast down the side, the questions the API asks across the top, `writer`, `viewer` and `decider`. Each
heading carries the model's own definition as a tooltip and as screen-reader text.

| A cell              | Looks like                                     | Means                                                                                                                                               |
| ------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Allowed             | `✓` on a quiet success tint                    | The model answers true                                                                                                                              |
| Not allowed         | `✗` in muted text, no fill                     | No path reaches the person                                                                                                                          |
| Excluded            | `✗` with a dashed underline in destructive red | A path reaches the person, and `but not` removes it: "nobody decides their own"                                                                     |
| Below the threshold | `✗` with the condition chip in amber           | The only path that reaches the person goes through a condition, and the condition is false for this amount                                          |
| Missing context     | `?` in amber                                   | The condition needs a value the question did not give. OpenFGA answers an error here, and the API turns that into 503. Shown, never treated as a no |

Every cell is a link to the same URL with `cell=` set, and the one in the URL gets the focus ring. Seen from far
off, a whole column of greens is what a presenter points at, so the grid stays quiet: no counts, no badges.

**Why**, under the grid, explains the selected cell. It opens with the definition, written as in the model, then
lists the path as numbered steps. The numbering is real here: each step depends on the one before it.

```
Why Bob is a decider of report:alice-600

decider: (approver from company or manager from owner_team) but not employee

  1  report:alice-600 #owner_team → team:field              written by the API when Alice filed it
  2  team:field #manager → user:bob                         written by acme:provision
  3  but not employee: user:bob is not the employee         Alice is
```

For a refusal, it lists each branch the model tried and where it stopped:

```
Why Carol is not a decider of report:alice-42

  approver from company
    1  report:alice-42 #company → company:acme
    2  company:acme #approver → role:finance#member, under large_amount
    3  large_amount(amount: 4200, threshold: 50000): 4200 >= 50000 is false        ← stopped here
  manager from owner_team
    1  report:alice-42 #owner_team → team:field
    2  team:field #manager → user:bob, not Carol                                    ← stopped here
```

The step that decided gets the emphasis: the condition that was false, the exclusion that removed someone. Each
step names who wrote the relationship. That shows the point of the API's configuration doc: part of the policy is
in the data.

## Editing the model

With JavaScript, the source has an **Edit** button. The text becomes an editor in place, the page parses it as you
type, and the graph and the grid follow. Without JavaScript, the button is not shown.

- A parse error appears under the editor with its line and column. The grid and graph keep the last model that
  parsed, under a banner: "Showing the last version that parsed (line 41: expected a relation name)".
- The edited model stays in the browser's `sessionStorage` and nowhere else. **Reset** brings back the copy the app
  ships. A banner says "Edited here, not in force" for as long as the edit lasts.
- While the model is edited, **Download test** is made in the browser from the edited model, by the same function
  the server uses, and a second link downloads the edited `acme.fga` that the test file's `model_file` names.
- The page never provisions a model. Putting a model in force is `make provision` in the API, after a review.

## The evaluator

`lib/fga/` evaluates the model the way OpenFGA does, for the part of the language `acme.fga` uses. It is pure
functions with no network calls, so every scenario becomes a unit test.

```ts
type Ref = { type: string; id: string; relation?: string }; // user:bob, role:finance#member

interface Tuple {
  id: string; // stable, for the `off` parameter
  object: Ref;
  relation: string;
  user: Ref;
  condition?: { name: string; context: Record<string, number | string | boolean> };
  writtenBy: "clavia" | "provision" | "api";
}

type Answer = "allowed" | "denied" | "excluded" | "condition-false" | "missing-context";

interface Trace {
  rule: string; // the expression as written: "manager from owner_team"
  answer: Answer;
  steps: Step[]; // the path, or where it stopped
  branches?: Trace[]; // for or, and, but not
}

function parse(source: string): Model; // throws ParseError with line and column
function check(
  model: Model,
  tuples: Tuple[],
  q: {
    object: Ref;
    relation: string;
    user: Ref;
    context: Record<string, unknown>;
  },
): Trace;
```

**Supported**: `schema 1.1`; direct restrictions (`[user]`, `[role#member]`, `[user:*]`); `with <condition>`;
computed relations; `<relation> from <tupleset>`; `or`, `and`, `but not` and parentheses; conditions over `int`,
`uint`, `double`, `bool` and `string` parameters, with comparisons, `&&`, `||`, `!` and arithmetic.

**Not supported**: modules and `extend type`, and the rest of CEL (lists, maps, timestamps, IP addresses). The
parser names what it met: "`ipaddress` conditions are not supported here".

**Rules it must get right**, each one a unit test:

1. A conditional relationship counts only when its condition is true. The context merges the relationship's values
   with the question's, and the relationship's win on a clash, as in OpenFGA.
2. A condition parameter missing from both is `missing-context`, never `denied`.
3. `from` follows only relationships whose user is a plain object (`team:field`), never a userset.
4. `but not` is evaluated when the base allows, and its trace says who was removed.
5. A cycle in the relationships ends with "cycle" in the trace, not a stack overflow. The depth limit is 25, as
   in OpenFGA.

**Kept honest by** a test in `lib/fga/` that runs scenarios 13 to 18 of [scenarios.md](scenarios.md) through the
evaluator. When the model changes and a scenario's answer changes, that test fails here before the live demo does.

## The scenario

What `make provision` writes, plus four reports. The cast is [lib/cast.ts](../lib/cast.ts), and the ids are those
names in lower case, because the page is about the model, not about Clavia's account ids.

| Written by     | Relationship                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Clavia         | `role:finance#member@user:carol`, `role:admin#member@user:charlie`                                                               |
| acme:provision | `company:acme#auditor@role:finance#member`, `company:acme#auditor@role:admin#member`                                             |
| acme:provision | `company:acme#approver@role:finance#member` with `large_amount {threshold: 50000}`                                               |
| acme:provision | `company:acme#approver@role:admin#member` with `large_amount {threshold: 0}`                                                     |
| acme:provision | `team:field#member@user:alice`, `team:field#member@user:bob`, `team:field#manager@user:bob`, `team:back-office#member@user:dave` |
| The API        | For each report: `#employee`, `#company@company:acme`, and `#owner_team` unless the person has no team                           |

| Report      | Employee | Team        | Amount | Shows                                                                     |
| ----------- | -------- | ----------- | ------ | ------------------------------------------------------------------------- |
| `alice-600` | Alice    | field       | €600   | Scenarios 13 and 16: Bob and Carol both decide it, by two different paths |
| `alice-42`  | Alice    | field       | €42    | Scenario 15: Carol is below the threshold, Bob is not                     |
| `dave-120`  | Dave     | back-office | €120   | Scenario 14: a team with no manager, so only Charlie decides it           |
| `bob-80`    | Bob      | field       | €80    | Scenario 18: Bob manages the team and is still excluded                   |

## The test file

`GET /model/acme.fga.yaml?…` answers the scenario as it stands on the page, with the relationships switched off
left out, as an [OpenFGA test file](https://openfga.dev/docs/modeling/testing):

```yaml
name: Acme Expenses, from the model explorer
model_file: ./acme.fga
tuples:
  - user: role:finance#member
    relation: approver
    object: company:acme
    condition:
      name: large_amount
      context:
        threshold: 50000
  # …every relationship that is switched on
tests:
  - name: alice-600 at €600
    check:
      - user: user:carol
        object: report:alice-600
        context:
          amount: 60000
        assertions:
          writer: false
          viewer: true
          decider: true
      # …one entry per person
```

Saved next to `acme.fga` in the API, `fga model test --tests acme.fga.yaml` runs it against the real OpenFGA. A
question the sandbox answered `missing-context` is left out of the assertions, with a YAML comment saying why.

## Accessibility

- The grid is a `<table>` with row and column headers. Each cell's link text is a sentence: "Bob may decide
  alice-600: yes, as the field team's manager".
- Allowed, denied and excluded differ in glyph and underline, not only in colour.
- The graph has a text alternative: the **Why** list is that alternative, and the SVG is `aria-hidden` with a
  caption pointing to it.
- The amount range has a visible value and the number field beside it. Arrow keys move it in €10 steps.
- The highlight transitions in the graph are dropped under `prefers-reduced-motion`.

## Not now

- **Asking the real OpenFGA.** A "Live" switch that asks Clavia's Authorization API with the signed-in person's
  relationships, beside the sandbox's answer. It needs the app to speak to `/access/v1`, which it does not do yet.
- **ListObjects**: "which reports may Carol see", as a column. Simple with the evaluator, but it adds a second kind
  of question to a page about one.
- **Writing the model back.** Out of scope by design, see [Editing the model](#editing-the-model).

## Decisions

1. **Where the model comes from: the API.** It serves `resources/authorization/acme.fga` as it ships it, at a public
   `GET /v1/authorization-model`, and the page reads it there at every request (`lib/fga/source.ts`). One source,
   no copy to drift. It is the model `acme:provision` puts in force, not one read back from Clavia: reading what is
   in force would need the app to hold a Management API grant, for a page that only explains. The tests cannot ask
   a running API, so they read a copy, `test/fga/acme.fga`, and a test fails when it differs from the API
   repository's file wherever that repository sits beside this one.
2. **The threshold on the slider** is read from the scenario's finance approver relationship (`financeThreshold`),
   so switching that relationship off removes the tick, and changing its threshold moves it.
