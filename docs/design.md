# The look of the demo

Acme Expenses is an internal expense-claim tool whose real job is to make an authorization decision
legible: who the token says you are, what it carries, which reports you may touch, and why you were
refused. The design serves that, and is kept in `app/globals.css` — one stylesheet, no framework.

## Concept: the green-bar ledger and the stamped docket

Expense claims have their own vernacular: continuous-feed green-bar printouts, rubber stamps, a
decision signed by somebody who is not you. The pages borrow that structure rather than its
nostalgia — ruled alternating rows for the queue, a stamp on a report once it has been decided — and
put the thing this demo is about where a letterhead goes: the **pass rail** under the masthead states,
in live data from `GET /v1/me`, who the token says you are, what it carries and how strongly you
signed in. Authorization is not a debug drawer here; it is the letterhead.

## Colour

| Token        | Value     | Role                                                        |
| ------------ | --------- | ----------------------------------------------------------- |
| `--paper`    | `#FAFBF8` | the ground: near-white with a whisper of green, never cream |
| `--bar`      | `#EEF2EB` | the ledger's alternating stripe, and the rail's ground      |
| `--ink`      | `#1B2A2B` | text: a deep blue-green ink, not a tinted black             |
| `--ink-soft` | `#5F7272` | labels and secondary prose                                  |
| `--rule`     | `#CAD5CC` | every hairline                                              |
| `--stamp`    | `#8C2B20` | one signal: a rejection, and a refusal                      |
| `--go`       | `#1C6B46` | the other: an approval                                      |

A status has no colour of its own until somebody has decided: `draft` and `submitted` are ink.
Dark mode remaps the same seven tokens; the concept does not change.

The masthead's **theme switch** (System, Light, Dark) is a plain form posting to `/theme`, which keeps
the choice in the `acme_theme` cookie for a year and sends the reader back to the page they were on.
The layout sets `data-theme` on `<html>` from that cookie, so the server renders the chosen theme at
once, with no script and no flash; "System" removes the cookie and `prefers-color-scheme` decides.

## Type

- **Archivo** (self-hosted variable, 400–700) for everything a person reads. A squarish grotesque
  with a form-like bearing, set tight at display sizes.
- **Spline Sans Mono** (self-hosted variable, 400–600) only where the content _is_ machine text: a
  subject, a scope string, a report id. Never for a label.
- Amounts are Archivo with tabular numerals, right-aligned — money is read by people, not machines.

Both are in `public/fonts`, so neither the build nor the container reaches the network for them.

## Layout

Left-aligned, one column: 56rem for the ledger, 34rem for a form, prose under 68 characters.

```
 Acme Expenses                                      Sign out      masthead, hairline under
 Alice Martin │ read:expenses write:expenses │ one factor         the pass rail

 Expense reports                                                  page title
 Your token carries read:expenses, so these are your own.         one line, plain prose

  Report                            Amount   Status
 ──────────────────────────────────────────────────────
  Taxi to the client                €42.00   draft               rows alternate --bar
  Hotel, two nights                €310.00   submitted
  Conference ticket                €560.00   approved
 ──────────────────────────────────────────────────────
```

A report is a docket: title, the amount at display size, the facts in a ruled box, and — only once
somebody has decided — the stamp.

## What the pages say

The demo is about a decision, so every page closes the loop on one:

- an action answers in words that carry the consequence — "Submitted. Nobody decides their own report, so it
  is somebody else's now" — in the same place a refusal appears;
- a refusal names the rule that was in the way. A `403` on a decision is not "not yours to do" but "a scope lets
  you ask for a decision; the relationships make it", because that is what the API checked;
- a report with nothing to do on it says what it is waiting for, and on whom;
- an empty ledger invites: "No reports yet. File the first one below.";
- the form teaches the model's own rule where it is useful: above €500, only finance decides.

## Principles

1. The authorization facts are letterhead, in live data, on every page.
2. Spend the boldness in one place: the stamp. Everything else is ink, hairlines and ruled rows.
3. Structure encodes content. Rows alternate because this is a ledger; the stamp exists only when a
   decision does. No numbered markers (nothing here is a sequence), no eyebrow labels, no cards.
4. A refusal is a direction, in the interface's voice, where the action was.
5. A button says what happens and keeps its word: "Approve" leaves the report `approved`.
