"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/**
 * A submit button that says it is working and refuses a second click while the action runs. Without JavaScript it
 * is an ordinary submit button, and the form posts as it always did.
 */
export default function ActionButton({
  children,
  busy,
  variant,
}: {
  children: string;
  busy: string;
  variant?: ComponentProps<typeof Button>["variant"];
}) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant={variant} disabled={pending}>
      {pending ? busy : children}
    </Button>
  );
}
