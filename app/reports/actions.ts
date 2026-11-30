"use server";

// What the reports pages can do, each one a call to the API with the session's access token. The token is attached
// on the server and never reaches the browser. A refusal comes back as `?error=<status>` on the page the form was
// on, so every page stays server-rendered and the demo runs with no JavaScript at all.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { apiUrl, parseReport } from "@/lib/api";
import { clavia } from "@/lib/clavia";

export async function fileReport(form: FormData): Promise<void> {
  const title = String(form.get("title") ?? "").trim();
  const euros = Number(form.get("amount"));
  if (title === "" || !Number.isFinite(euros) || euros <= 0) redirect("/reports?error=422");

  const answer = await clavia.fetch(apiUrl("/v1/reports"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // The API deals in cents, and in whole numbers only.
    body: JSON.stringify({ title, amount: Math.round(euros * 100), currency: "EUR" }),
  });
  if (!answer.ok) redirect(`/reports?error=${answer.status}`);

  const report = parseReport(await answer.json());
  revalidatePath("/reports");
  redirect(`/reports/${report.id}`);
}

async function act(form: FormData, action: "submit" | "approve" | "reject"): Promise<void> {
  const id = String(form.get("id") ?? "");
  const answer = await clavia.fetch(apiUrl(`/v1/reports/${id}/${action}`), { method: "POST" });
  if (!answer.ok) redirect(`/reports/${id}?error=${answer.status}`);

  revalidatePath(`/reports/${id}`);
  revalidatePath("/reports");
  redirect(`/reports/${id}`);
}

export async function submitReport(form: FormData): Promise<void> {
  return act(form, "submit");
}

export async function approveReport(form: FormData): Promise<void> {
  return act(form, "approve");
}

export async function rejectReport(form: FormData): Promise<void> {
  return act(form, "reject");
}
