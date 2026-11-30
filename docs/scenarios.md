# Scenarios

What the demo shows, in the order to show it. Each is checked by hand against a running stack until the end-to-end
suite (Playwright against Clavia, a later slice) takes it over; the smoke tests in `e2e/` cover only what a visitor
without a session sees.

| #   | Scenario                                       | What to watch                                                                                   |
| --- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | Visitor opens `/`                              | Public page, no cookie, no token                                                                |
| 2   | Visitor opens `/me`                            | Redirected to Clavia's sign-in, then back to `/me` after sign-in                                |
| 3   | Sign in as an employee                         | `/me` shows the API's view: `kind: person`, scopes `read:expenses write:expenses`               |
| 4   | Change the person's role at Clavia (`manager`) | After the next sign-in, `approve:expenses` appears; the token narrows to the roles, never wider |
| 5   | Sign out                                       | The session ends here and at Clavia; `/me` sends you to sign in again                           |
| 6   | An operator ends the session at Clavia         | Back-channel logout: the next request here has no session                                       |

Slices to come: expense reports with OpenFGA decisions (a manager approves their own team's reports only), step-up
(a large amount asks for a second factor, RFC 9470), and a third-party application with consent.
