/**
 * The people `acme provision` creates, and what the authorization model lets each of them do. The accounts
 * themselves are the API's (src/Application/Provisioning/AcmeBlueprint.php in clavia-acme-demo-api); this list is
 * the demo's front door, so a visitor knows who to sign in as and what to watch for.
 */
export interface CastMember {
  name: string;
  email: string;
  role: string;
  can: string;
}

export const CAST: CastMember[] = [
  {
    name: "Alice Martin",
    email: "alice@acme.test",
    role: "employee, field",
    can: "Files and submits her own reports, and sees nobody else’s.",
  },
  {
    name: "Dave Lefevre",
    email: "dave@acme.test",
    role: "employee, back office",
    can: "The same, in another team — so Bob is not his manager.",
  },
  {
    name: "Bob Durand",
    email: "bob@acme.test",
    role: "manager, field",
    can: "Decides what the field team submits, and never his own report.",
  },
  {
    name: "Carol Bernard",
    email: "carol@acme.test",
    role: "finance",
    can: "Sees every report, and decides one worth €500 or more.",
  },
  {
    name: "Charlie Petit",
    email: "charlie@acme.test",
    role: "admin",
    can: "Sees every report, and decides any amount.",
  },
];

/** The password every demo account signs in with (AcmeBlueprint::DEMO_PASSWORD). */
export const CAST_PASSWORD = "acme-demo-password";
