# Clavia Acme demo: the app

The front end of **Acme Expenses**, a demonstration of [Clavia](https://github.com/clavia-auth/clavia): sign in, roles,
and business decisions made by OpenFGA. A Next.js application used as a **backend for frontend** with
[`@clavia-auth/next`](https://github.com/clavia-auth/clavia-js-next): the session lives on the server, the browser holds
an opaque `HttpOnly` cookie, and no token ever reaches it. It calls the
[Acme Expenses API](https://github.com/clavia-auth/clavia-acme-demo-api) from the server with the person's access
token.

## What is here

| File                         | Role                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `lib/clavia.ts`              | The one `createClavia`: Redis sessions, sign-in attempts and back-channel replay cache          |
| `app/auth/[action]/route.ts` | Sign-in, callback, sign-out, back-channel logout, all the SDK's                                 |
| `proxy.ts`                   | Sends a browser without a session to sign in (a shortcut; pages still ask)                      |
| `app/page.tsx`               | Public landing page: the cast to sign in as, and what each of them may do                       |
| `app/layout.tsx`             | The shell: `app/masthead.tsx` (navigation, theme switch, sign-out) over every page              |
| `app/theme.css`              | The theme: every colour and the radius, one hue to retint it ([docs/design.md](docs/design.md)) |
| `components/ui/`             | shadcn/ui components (`npx shadcn@latest add <name>` adds more)                                 |
| `app/me/page.tsx`            | Protected: who the API says is calling, then a sign-out form                                    |
| `app/reports/page.tsx`       | The reports the API lets this person see, and the form that files one                           |
| `app/reports/[id]/page.tsx`  | One report, with submit, approve and reject — offered by the token's scopes                     |
| `app/reports/actions.ts`     | The calls those forms make, each with the session's access token, on the server                 |

## Run it

1. Set up Clavia, the API and its Clavia configuration first (the API repository's README: `acme:provision` creates the
   API, roles and both clients in Clavia and writes this application's client id and secret to `var/app.env`).
   It also makes the people to sign in as, password `acme-demo-password`: `alice@acme.test` (employee),
   `bob@acme.test` (manager), `carol@acme.test` (finance), `charlie@acme.test` (admin).
2. Local https on `app.acme.test`: [docs/local-https.md](docs/local-https.md).
3. `nvm use` (Node 22, see `.nvmrc`), `npm install`, `cp .env.example .env.local`, fill it in, `npm run dev` (port 3100: the Clavia
   dashboard keeps 3000).

`npm run check` runs Prettier, ESLint, the type check and the tests; CI also builds.

The UI is Tailwind CSS v4 and shadcn/ui; how to change the theme is in [docs/design.md](docs/design.md). The Geist
typefaces come from the `geist` package, so neither the build nor the container reaches the network for them.

## Licence

BSD 3-Clause, see [LICENSE](LICENSE).
