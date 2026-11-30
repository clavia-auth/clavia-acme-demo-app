# The look of the demo

Acme Expenses is an internal expense-claim tool whose real job is to make an authorization decision legible: who
the token says you are, what it carries, which reports you may touch, and why you were refused. The UI stays out of
the way of that: [shadcn/ui](https://ui.shadcn.com) components on [Tailwind CSS v4](https://tailwindcss.com), a
slate palette with a blue tint, Geist and Geist Mono.

## Where things are

| File               | What                                                                              |
| ------------------ | --------------------------------------------------------------------------------- |
| `app/theme.css`    | **The theme**: every colour token, light and dark, and the radius. Edit this one. |
| `app/globals.css`  | The wiring: Tailwind, the `dark:` variant, the tokens mapped to utilities         |
| `components.json`  | shadcn/ui's configuration (style `radix-nova`, Lucide icons)                      |
| `components/ui/`   | shadcn/ui components, as the CLI wrote them                                       |
| `components/*.tsx` | The app's own: page header, status badge, the stamp, the outcome of an action     |

## Changing the theme

Everything is in `app/theme.css`:

- **`--hue`** tints the whole app — the primary colour, the focus ring, and a trace of it in every grey and border.
  `250` is the default blue; `270` indigo, `220` sky, `195` cyan, `160` teal, `300` violet.
- **`--radius`** rounds every corner: `0` square, `0.375rem` tight, `0.625rem` the default, `1rem` soft.
- **Any token** can be set outright. They are shadcn/ui's standard names, so a theme exported from
  [tweakcn](https://tweakcn.com) or the [shadcn/ui themes](https://ui.shadcn.com/themes) page replaces the `:root`
  block and its `@variant dark` block as it comes. `--success` is this app's own (an approval); keep it.

Colours are OKLCH, so lightness is perceptual: changing `--hue` keeps every contrast as it was.

## Light, dark and system

The masthead's theme switch (System, Light, Dark) is a plain form posting to `/theme`, which keeps the choice in the
`acme_theme` cookie for a year and sends the reader back to the page they were on. The layout puts `.light` or
`.dark` on `<html>` from that cookie; System puts neither, and `prefers-color-scheme` decides. The `dark:` variant
and the dark tokens follow both, so the server renders the chosen theme at once — no script, no flash.

## Adding a component

`npx shadcn@latest add <name>` writes it to `components/ui/` and its dependencies to `package.json`. A component
that needs new tokens (the sidebar's, the charts') already has them in `app/theme.css`.

## Principles

1. The pages are server-rendered and their forms work without JavaScript; a component that needs a script to be
   usable at all (a dropdown menu, a dialog) is a last resort.
2. Spend the boldness in one place: the **stamp** (`components/stamp.tsx`) a report gets once somebody has decided
   it — double-ruled, uppercase, a little askew, green for approved, red for rejected. Until then a status is a quiet
   badge, and the primary blue is for what to do next.
3. Machine text (a scope, a subject, an id) is set in Geist Mono; everything a person reads is Geist.
4. A refusal is a direction, in the interface's voice, where the action was.
