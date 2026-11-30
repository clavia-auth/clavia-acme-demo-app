# Local HTTPS

The demo runs over https on dedicated names, as a real deployment does: the session cookie is `Secure`, and Clavia
refuses plain http issuers outside development.

| Name               | Serves                                                                          |
| ------------------ | ------------------------------------------------------------------------------- |
| `app.acme.test`    | This application (Caddy in front of `next dev` on port 3100)                    |
| `api.acme.test`    | The Acme Expenses API (Caddy and PHP-FPM, in the API repository's compose file) |
| `auth.clavia.test` | Clavia itself, from your Clavia checkout                                        |

The dev server listens on **3100**, not Next's default 3000, which the Clavia dashboard keeps (Clavia's Caddy forwards `/dashboard` there), so both run side by side. The API repository's Caddy forwards `app.acme.test` to `host.docker.internal:3100` (`ACME_APP_UPSTREAM`).

`.test` is reserved by RFC 6761. Never `.local` (macOS resolves it through Bonjour, seconds per lookup).

1. **Names and certificates**: `make setup` in the API repository does both — `127.0.0.2 app.acme.test
   api.acme.test` in `/etc/hosts`, the macOS loopback alias, and the mkcert certificate its Caddy serves these names
   with. Nothing of the sort lives here: this repository has no Caddy and no `certs/`.
2. **Clavia**: its own `./setup-ssl.sh` does the same for `*.clavia.test`.
3. **Trust for Node**: Node does not read the system store. Export `NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"` in your shell profile (and in the
   environment of your IDE's run configuration): Node reads it at start, so `.env.local` is too late. This lets this server call `https://auth.clavia.test` and `https://api.acme.test`.
4. **Run**: `cp .env.example .env.local`, fill it from the API repository's `var/app.env`, then `npm run dev`.
