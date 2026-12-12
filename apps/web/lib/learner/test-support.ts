import { vi } from "vitest";

import { serializeCompletedLessonIds } from "./lesson-completion-cookie";

/** A minimal stand-in for the object `cookies()` returns, backed by a plain map. */
export function createCookieJar(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));

  return {
    get: (name: string) => (store.has(name) ? { name, value: store.get(name) } : undefined),
    set: vi.fn((name: string, value: string, _options?: unknown) => {
      store.set(name, value);
    }),
    store,
  };
}

export type CookieJar = ReturnType<typeof createCookieJar>;

/**
 * Lesson ids whose serialized cookie value is exactly `length` characters, so tests can sit right on the size limit.
 * The ids are valid and distinct, and are made as long as the format allows to keep the list short.
 */
export function lessonIdsForValueOfLength(length: number): string[] {
  const ids: string[] = [];
  let remaining = length - "v1:".length;

  while (remaining > 0) {
    const room = remaining - (ids.length > 0 ? 1 : 0);
    let idLength = Math.min(100, room);

    // Leaving exactly one character would leave no room for another id, which needs a comma and a character.
    if (room - idLength === 1) {
      idLength -= 1;
    }

    const stem = `a${ids.length.toString(36)}`;

    ids.push(stem.length >= idLength ? stem.slice(0, idLength) : stem.padEnd(idLength, "x"));
    remaining -= idLength + (ids.length > 1 ? 1 : 0);
  }

  if (serializeCompletedLessonIds(ids).length !== length) {
    throw new Error(`Could not build a value of length ${length}`);
  }

  return ids;
}
