import { cookies } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getLearnerLessonContexts } from "@/lib/catalogue/service";
import { createClient } from "@/lib/supabase/server";

import { completeLesson } from "./actions";
import {
  lessonCompletionCookieName,
  MAX_COOKIE_VALUE_BYTES,
  serializeCompletedLessonIds,
} from "./lesson-completion-cookie";
import { type CookieJar, createCookieJar, lessonIdsForValueOfLength } from "./test-support";

// Only the Supabase client and the cookie store are replaced. The action, the catalogue service and the cookie
// handling are the real code.
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const CANNOT_COMPLETE = "This lesson can't be marked complete right now.";
const cookieFor = (learnerId: string) => lessonCompletionCookieName(learnerId) as string;

let jar: CookieJar;

function signInAs(id: string | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: id ? { id } : null } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

beforeEach(() => {
  jar = createCookieJar();
  vi.mocked(cookies).mockResolvedValue(jar as never);
  signInAs(ALICE);
});

describe("completeLesson authentication", () => {
  it("refuses a signed-out user and writes nothing", async () => {
    signInAs(null);

    expect(await completeLesson({ lessonId: "animal-sounds" })).toEqual({ error: "You are not signed in.", ok: false });
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("reports the authentication problem before validating the input", async () => {
    signInAs(null);

    expect(await completeLesson("garbage" as never)).toEqual({ error: "You are not signed in.", ok: false });
  });

  it("records the lesson for the signed-in learner", async () => {
    expect(await completeLesson({ lessonId: "animal-sounds" })).toEqual({ ok: true });
    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-sounds");
  });

  it("takes the learner from the session, never from the request", async () => {
    const result = await completeLesson({ learnerId: BOB, lessonId: "animal-sounds" } as never);

    expect(result.ok).toBe(true);
    expect(jar.store.has(cookieFor(BOB))).toBe(false);
    expect(jar.store.has(cookieFor(ALICE))).toBe(true);
  });
});

describe("completeLesson validation", () => {
  const long = "a".repeat(101);

  it.each([
    ["null input", null],
    ["string input", "x"],
    ["an empty object", {}],
    ["a missing lesson id", { other: "animal-sounds" }],
    ["an empty lesson id", { lessonId: "" }],
    ["a blank lesson id", { lessonId: "   " }],
    ["a numeric lesson id", { lessonId: 5 }],
    ["an upper-case lesson id", { lessonId: "Animal-Sounds" }],
    ["a lesson id with a comma", { lessonId: "animal-sounds,animal-names" }],
    ["a path-like lesson id", { lessonId: "../animal-sounds" }],
    ["an over-long lesson id", { lessonId: long }],
    ["a 1 MB lesson id", { lessonId: "a".repeat(1_000_000) }],
  ])("rejects %s with the generic error and writes nothing", async (_name, input) => {
    expect(await completeLesson(input as never)).toEqual({ error: CANNOT_COMPLETE, ok: false });
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("rejects a lesson that does not exist", async () => {
    expect(await completeLesson({ lessonId: "not-a-lesson" })).toEqual({ error: CANNOT_COMPLETE, ok: false });
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("rejects a lesson the learner cannot open", async () => {
    const locked = (await getLearnerLessonContexts()).filter((context) => context.lesson.availability === "locked");

    expect(locked.length).toBeGreaterThan(0);

    for (const { lesson } of locked) {
      expect(await completeLesson({ lessonId: lesson.id }), lesson.id).toEqual({ error: CANNOT_COMPLETE, ok: false });
    }

    expect(jar.set).not.toHaveBeenCalled();
  });

  it("accepts every lesson the learner can open", async () => {
    const open = (await getLearnerLessonContexts()).filter((context) => context.lesson.availability === "available");

    for (const { lesson } of open) {
      expect(await completeLesson({ lessonId: lesson.id }), lesson.id).toEqual({ ok: true });
    }
  });
});

describe("completeLesson state", () => {
  it("is idempotent", async () => {
    await completeLesson({ lessonId: "animal-sounds" });
    await completeLesson({ lessonId: "animal-sounds" });

    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-sounds");
  });

  it("adds to earlier completions", async () => {
    await completeLesson({ lessonId: "animal-sounds" });
    await completeLesson({ lessonId: "describing-animals" });

    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-sounds,describing-animals");
  });

  it("keeps each account's progress apart in the same browser", async () => {
    await completeLesson({ lessonId: "animal-sounds" });
    signInAs(BOB);
    await completeLesson({ lessonId: "describing-animals" });

    expect(jar.store.get(cookieFor(ALICE))).toBe("v1:animal-sounds");
    expect(jar.store.get(cookieFor(BOB))).toBe("v1:describing-animals");
  });
});

describe("completeLesson when the cookie is full", () => {
  const fullCookie = () => serializeCompletedLessonIds(lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES));

  it("refuses with the generic error and writes nothing", async () => {
    const before = fullCookie();

    jar = createCookieJar({ [cookieFor(ALICE)]: before });
    vi.mocked(cookies).mockResolvedValue(jar as never);

    expect(await completeLesson({ lessonId: "animal-sounds" })).toEqual({ error: CANNOT_COMPLETE, ok: false });
    expect(jar.set).not.toHaveBeenCalled();
    expect(jar.store.get(cookieFor(ALICE))).toBe(before);
  });
});
