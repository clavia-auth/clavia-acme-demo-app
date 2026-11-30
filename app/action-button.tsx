"use client";

import { useFormStatus } from "react-dom";

/**
 * A submit button that says it is working and refuses a second click while the action runs. Without JavaScript it
 * is an ordinary submit button, and the form posts as it always did.
 */
export default function ActionButton({
  children,
  busy,
  className = "button",
}: {
  children: string;
  busy: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button className={className} type="submit" disabled={pending}>
      {pending ? busy : children}
    </button>
  );
}
