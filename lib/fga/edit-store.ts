/**
 * Where an edited model lives: this tab's `sessionStorage`, and nowhere else (docs/model-explorer.md, "Editing the
 * model"). Nothing here is ever sent anywhere; putting a model in force is `make provision` in the API, after a
 * review. Read through `useSyncExternalStore`, so the server renders the API's model and the browser takes over.
 */

const KEY = "acme.model-explorer.edited";
const listeners = new Set<() => void>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The edited text, or null when there is none — or when the browser keeps no storage, which loses nothing. */
export function readEdit(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** On the server, and before hydration, nothing has been edited. */
export function readEditOnServer(): string | null {
  return null;
}

/** Keep an edit, or forget it with null. */
export function writeEdit(text: string | null): void {
  try {
    if (text === null) window.sessionStorage.removeItem(KEY);
    else window.sessionStorage.setItem(KEY, text);
  } catch {
    // A private window or blocked storage: the edit lasts as long as the page, which is all it was for.
  }
  for (const listener of listeners) listener();
}
