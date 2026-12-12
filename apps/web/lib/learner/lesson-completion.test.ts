import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createClient } from "@/lib/supabase/server";

import { getCompletedLessonIds, getCurrentLearnerId, recordLessonCompletion } from "./lesson-completion";
import {
  LESSON_COMPLETION_MAX_AGE_SECONDS,
  lessonCompletionCookieName,
  MAX_COOKIE_VALUE_BYTES,
  serializeCompletedLessonIds,
} from "./lesson-completion-cookie";
import { type CookieJar, createCookieJar, lessonIdsForValueOfLength } from "./test-support";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const cookieFor = (learnerId: string) => lessonCompletionCookieName(learnerId) as string;

function signInAs(id: string | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: id ? { id } : null } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

function useJar(initial: Record<string, string> = {}): CookieJar {
  const jar = createCookieJar(initial);

  vi.mocked(cookies).mockResolvedValue(jar as never);

  return jar;
}

beforeEach(() => {
  signInAs(ALICE);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getCurrentLearnerId", () => {
  it("is the signed-in user's id from the session", async () => {
    expect(await getCurrentLearnerId()).toBe(ALICE);
  });

  it("is null when nobody is signed in", async () => {
    signInAs(null);

    expect(await getCurrentLearnerId()).toBeNull();
  });
});

describe("getCompletedLessonIds", () => {
  it("reads the signed-in learner's completions", async () => {
    useJar({ [cookieFor(ALICE)]: serializeCompletedLessonIds(["animal-names", "animal-sounds"]) });

    expect([...(await getCompletedLessonIds())].sort()).toEqual(["animal-names", "animal-sounds"]);
  });

  it("is empty when the learner has no cookie", async () => {
    useJar();

    expect((await getCompletedLessonIds()).size).toBe(0);
  });

  it("is empty when nobody is signed in, even if a cookie is present", async () => {
    signInAs(null);
    useJar({ [cookieFor(ALICE)]: serializeCompletedLessonIds(["animal-names"]) });

    expect((await getCompletedLessonIds()).size).toBe(0);
  });

  it("never shows one account's progress to another account on the same browser", async () => {
    useJar({ [cookieFor(ALICE)]: serializeCompletedLessonIds(["animal-names"]) });
    signInAs(BOB);

    expect((await getCompletedLessonIds()).size).toBe(0);
  });

  it("gives an account its own progress back when it signs in again", async () => {
    const jar = useJar({
      [cookieFor(ALICE)]: serializeCompletedLessonIds(["animal-names"]),
      [cookieFor(BOB)]: serializeCompletedLessonIds(["drinks"]),
    });

    expect([...(await getCompletedLessonIds())]).toEqual(["animal-names"]);

    signInAs(BOB);

    expect([...(await getCompletedLessonIds())]).toEqual(["drinks"]);
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("ignores a cookie that has been tampered with", async () => {
    useJar({ [cookieFor(ALICE)]: "v1:../../etc,<script>,ok-lesson" });

    expect([...(await getCompletedLessonIds())]).toEqual(["ok-lesson"]);
  });

  it("ignores a cookie in an unknown format", async () => {
    useJar({ [cookieFor(ALICE)]: "garbage" });

    expect((await getCompletedLessonIds()).size).toBe(0);
  });
});

describe("recordLessonCompletion", () => {
  it("writes the learner's cookie with the lesson in it", async () => {
    const jar = useJar();

    expect(await recordLessonCompletion(ALICE, "animal-sounds")).toBe(true);
    expect(jar.set).toHaveBeenCalledTimes(1);
    expect(jar.set.mock.calls[0]?.[0]).toBe(cookieFor(ALICE));
    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-sounds");
  });

  it("keeps earlier completions", async () => {
    const jar = useJar({ [cookieFor(ALICE)]: "v1:animal-names" });

    await recordLessonCompletion(ALICE, "animal-sounds");

    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-names,animal-sounds");
  });

  it("changes nothing when the lesson was already completed", async () => {
    const jar = useJar({ [cookieFor(ALICE)]: "v1:animal-names" });

    await recordLessonCompletion(ALICE, "animal-names");

    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-names");
  });

  it("leaves other accounts' cookies alone", async () => {
    const jar = useJar({ [cookieFor(BOB)]: "v1:drinks" });

    await recordLessonCompletion(ALICE, "animal-sounds");

    expect(jar.store.get(cookieFor(BOB))).toBe("v1:drinks");
  });

  it("sets a cookie that scripts cannot read, is not sent cross-site, and expires after 30 days", async () => {
    const jar = useJar();

    await recordLessonCompletion(ALICE, "animal-sounds");

    expect(jar.set.mock.calls[0]?.[2]).toMatchObject({
      httpOnly: true,
      maxAge: LESSON_COMPLETION_MAX_AGE_SECONDS,
      path: "/",
      sameSite: "lax",
    });
    expect(LESSON_COMPLETION_MAX_AGE_SECONDS).toBe(30 * 24 * 60 * 60);
  });

  it("marks the cookie secure in production only", async () => {
    const jar = useJar();

    vi.stubEnv("NODE_ENV", "production");
    await recordLessonCompletion(ALICE, "animal-sounds");
    vi.stubEnv("NODE_ENV", "development");
    await recordLessonCompletion(ALICE, "animal-names");

    expect(jar.set.mock.calls[0]?.[2]).toMatchObject({ secure: true });
    expect(jar.set.mock.calls[1]?.[2]).toMatchObject({ secure: false });
  });

  it("refuses a learner id that is not safe in a cookie name, and writes nothing", async () => {
    const jar = useJar();

    expect(await recordLessonCompletion("bad;id", "animal-sounds")).toBe(false);
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe("recordLessonCompletion and the cookie size limit", () => {
  // "animal-sounds" and its comma add this many bytes to a full cookie.
  const NEW_LESSON_BYTES = "animal-sounds".length + 1;

  const fullCookieValue = (length: number) => serializeCompletedLessonIds(lessonIdsForValueOfLength(length));

  it("writes a cookie that ends up exactly at the limit", async () => {
    const jar = useJar({ [cookieFor(ALICE)]: fullCookieValue(MAX_COOKIE_VALUE_BYTES - NEW_LESSON_BYTES) });

    expect(await recordLessonCompletion(ALICE, "animal-sounds")).toBe(true);
    expect(jar.store.get(cookieFor(ALICE))).toHaveLength(MAX_COOKIE_VALUE_BYTES);
  });

  it("refuses, and writes nothing, when the result would be one byte over", async () => {
    const before = fullCookieValue(MAX_COOKIE_VALUE_BYTES - NEW_LESSON_BYTES + 1);
    const jar = useJar({ [cookieFor(ALICE)]: before });

    expect(await recordLessonCompletion(ALICE, "animal-sounds")).toBe(false);
    expect(jar.set).not.toHaveBeenCalled();
    expect(jar.store.get(cookieFor(ALICE))).toBe(before);
  });

  it("refuses a new lesson when the cookie is already full", async () => {
    const jar = useJar({ [cookieFor(ALICE)]: fullCookieValue(MAX_COOKIE_VALUE_BYTES) });

    expect(await recordLessonCompletion(ALICE, "animal-sounds")).toBe(false);
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("still accepts a lesson that is already recorded when the cookie is full", async () => {
    const ids = [...lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES - NEW_LESSON_BYTES), "animal-sounds"];
    const full = serializeCompletedLessonIds(ids);
    const jar = useJar({ [cookieFor(ALICE)]: full });

    expect(full).toHaveLength(MAX_COOKIE_VALUE_BYTES);
    expect(await recordLessonCompletion(ALICE, "animal-sounds")).toBe(true);
    expect(jar.store.get(cookieFor(ALICE))).toBe(full);
  });

  it("treats an oversized cookie as empty rather than reading part of it", async () => {
    useJar({ [cookieFor(ALICE)]: fullCookieValue(MAX_COOKIE_VALUE_BYTES + 1) });

    expect((await getCompletedLessonIds()).size).toBe(0);
  });
});
