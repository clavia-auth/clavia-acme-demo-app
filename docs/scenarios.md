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

## Expense reports

| #   | Scenario                                    | What to watch                                                                               |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 7   | Alice files a report at `/reports`          | A draft, hers; the form is there because her token carries `write:expenses`                 |
| 8   | Alice opens the report and submits it       | `draft` becomes `submitted`; she has no approve button, and the API would refuse her anyway |
| 9   | Bob (a manager) opens `/reports`            | He sees everybody's, because his token carries `approve:expenses`                           |
| 10  | Bob approves Alice's report                 | `approved`, with `decided_by_name` naming him (beside `decided_by_id`)                      |
| 11  | Bob files one of his own and submits it     | No approve button on his own: nobody decides their own, and the API answers 403 if asked    |
| 12  | Carol (finance) opens one of Alice's drafts | Nothing to do until it is submitted                                                         |
| 12a | Alice throws away a draft she filed twice   | Gone from her list, and the relationships written about it are forgotten with it            |
| 12b | Alice tries the same on a submitted one     | 409: it is a record somebody has been asked to act on, and the button is not offered        |

## Relationships, not scopes

With `ACME_AUTHORIZATION=relationships` the API asks Clavia, which asks OpenFGA. The scopes still decide what an
application may ask for; the model decides which report.

| #   | Scenario                                      | What to watch                                                                  |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| 13  | Bob approves Alice's report (both in `field`) | Allowed: he manages her team                                                   |
| 14  | Bob opens Dave's report (`back-office`)       | Not even visible: 404, because the API never confirms somebody else's          |
| 15  | Carol (finance) decides a €42 report          | Refused: finance decides from €500 up, which the relationship's condition says |
| 16  | Carol decides a €600 report, in either team   | Allowed                                                                        |
| 17  | Charlie (admin) decides anything, in any team | Allowed, at any amount                                                         |
| 18  | Anybody decides their own                     | Refused by the model itself (`but not employee`), not by the API's code        |
| 19  | Stop OpenFGA, then open `/reports`            | 503 and "nobody could say": no answer is never a yes                           |

Slices to come: step-up (a large amount asks for a second factor, RFC 9470), and a third-party application with
consent.
