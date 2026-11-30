"use server";

// What the reports pages can do, each one a call to the API with the session's access token. The token is attached
// on the server and never reaches the browser. The outcome comes back on the page the form was on: `?done=<what>`
// when the API did it, `?error=<status>&on=<attempt>` when it refused, so a refusal can say which rule was in the
// way. Every page stays server-rendered, and the forms work without JavaScript.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { apiUrl, parseReport } from "@/lib/api";
import { clavia } from "@/lib/clavia";

export async function fileReport(form: FormData): Promise<void> {
  const title = String(form.get("title") ?? "").trim();
  const euros = Number(form.get("amount"));
  if (title === "" || !Number.isFinite(euros) || euros <= 0) redirect("/reports?error=422&on=file");

  const answer = await clavia.fetch(apiUrl("/v1/reports"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // The API deals in cents, and in whole numbers only.
    body: JSON.stringify({ title, amount: Math.round(euros * 100), currency: "EUR" }),
  });
  if (!answer.ok) redirect(`/reports?error=${answer.status}&on=file`);

  const report = parseReport(await answer.json());
  revalidatePath("/reports");
  redirect(`/reports/${report.id}?done=filed`);
}

const DID: Record<"submit" | "approve" | "reject", string> = {
  submit: "submitted",
  approve: "approved",
  reject: "rejected",
};

async function act(form: FormData, action: "submit" | "approve" | "reject"): Promise<void> {
  const id = String(form.get("id") ?? "");
  const answer = await clavia.fetch(apiUrl(`/v1/reports/${id}/${action}`), { method: "POST" });
  if (!answer.ok) redirect(`/reports/${id}?error=${answer.status}&on=${action}`);

  revalidatePath(`/reports/${id}`);
  revalidatePath("/reports");
  redirect(`/reports/${id}?done=${DID[action]}`);
}

/**
 * Throw a draft away. The API decides whether it still is one: a report submitted while this page was open
 * comes back 409, and the page says so rather than pretending it is gone.
 */
export async function deleteReport(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  const answer = await clavia.fetch(apiUrl(`/v1/reports/${id}`), { method: "DELETE" });
  if (!answer.ok) redirect(`/reports/${id}?error=${answer.status}&on=delete`);

  revalidatePath("/reports");
  redirect("/reports?done=deleted");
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
