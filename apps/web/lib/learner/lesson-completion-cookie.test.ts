import { describe, expect, it, vi } from "vitest";
import {
  fitsInCookie,
  isLessonId,
  LESSON_COMPLETION_COOKIE_PREFIX,
  lessonCompletionCookieName,
  MAX_COOKIE_VALUE_BYTES,
  parseCompletedLessonIds,
  serializeCompletedLessonIds,
} from "./lesson-completion-cookie";
import { lessonIdsForValueOfLength } from "./test-support";

describe("isLessonId", () => {
  it.each(["animal-names", "a", "lesson-1", "a".repeat(100)])("accepts %s", (id) => {
    expect(isLessonId(id)).toBe(true);
  });

  it.each([
    ["an empty string", ""],
    ["upper case", "Animal-Names"],
    ["a comma, which would break the format", "a,b"],
    ["a space", "a b"],
    ["a leading hyphen", "-a"],
    ["a path", "../etc"],
    ["more than 100 characters", "a".repeat(101)],
    ["a number", 5],
    ["null", null],
  ])("rejects %s", (_name, id) => {
    expect(isLessonId(id)).toBe(false);
  });
});

describe("lessonCompletionCookieName", () => {
  it("gives each learner their own cookie", () => {
    expect(lessonCompletionCookieName("3f2b8c1e-aaaa-bbbb-cccc-1234567890ab")).toBe(
      `${LESSON_COMPLETION_COOKIE_PREFIX}3f2b8c1e-aaaa-bbbb-cccc-1234567890ab`,
    );
    expect(lessonCompletionCookieName("one")).not.toBe(lessonCompletionCookieName("two"));
  });

  it.each([
    ["an empty id", ""],
    ["a semicolon", "a;b"],
    ["a space", "a b"],
    ["an equals sign", "a=b"],
    ["a newline", "a\nb"],
    ["an id longer than 64 characters", "a".repeat(65)],
  ])("refuses %s, which is not safe in a cookie name", (_name, id) => {
    expect(lessonCompletionCookieName(id)).toBeNull();
  });
});

describe("parseCompletedLessonIds", () => {
  it("reads what serialize wrote", () => {
    expect(parseCompletedLessonIds(serializeCompletedLessonIds(["animal-names", "animal-sounds"]))).toEqual([
      "animal-names",
      "animal-sounds",
    ]);
  });

  it("returns nothing when there is no cookie", () => {
    expect(parseCompletedLessonIds(undefined)).toEqual([]);
    expect(parseCompletedLessonIds("")).toEqual([]);
    expect(parseCompletedLessonIds("v1:")).toEqual([]);
  });

  it.each([
    ["an unknown format version", "v2:animal-names"],
    ["no version", "animal-names,animal-sounds"],
    ["JSON", '{"completed":["animal-names"]}'],
  ])("ignores %s", (_name, raw) => {
    expect(parseCompletedLessonIds(raw)).toEqual([]);
  });

  it("drops invalid ids but keeps the valid ones", () => {
    expect(parseCompletedLessonIds("v1:animal-names,BAD ID,,../x,animal-sounds")).toEqual([
      "animal-names",
      "animal-sounds",
    ]);
  });

  it("removes duplicates", () => {
    expect(parseCompletedLessonIds("v1:a,a,b,a")).toEqual(["a", "b"]);
  });
});

describe("serializeCompletedLessonIds", () => {
  it("writes the versioned format", () => {
    expect(serializeCompletedLessonIds(["a", "b"])).toBe("v1:a,b");
  });

  it("never writes duplicates or invalid ids", () => {
    expect(serializeCompletedLessonIds(["a", "a", "NOT VALID", "b"])).toBe("v1:a,b");
  });
});

describe("the size limit", () => {
  it("keeps the whole cookie safely under the 4,096 bytes browsers allow, in the worst case", () => {
    const longestName = lessonCompletionCookieName("a".repeat(64)) as string;
    const attributes = "; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=lax".length;

    expect(longestName.length + 1 + MAX_COOKIE_VALUE_BYTES + attributes).toBeLessThan(4096);
  });

  it("accepts a value of exactly the limit", () => {
    const ids = lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES);
    const value = serializeCompletedLessonIds(ids);

    expect(value).toHaveLength(MAX_COOKIE_VALUE_BYTES);
    expect(fitsInCookie(value)).toBe(true);
    expect(parseCompletedLessonIds(value)).toEqual(ids);
  });

  it("rejects a value one over the limit, whole and not truncated", () => {
    const ids = lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES + 1);
    const value = serializeCompletedLessonIds(ids);

    expect(value).toHaveLength(MAX_COOKIE_VALUE_BYTES + 1);
    expect(fitsInCookie(value)).toBe(false);
    expect(parseCompletedLessonIds(value)).toEqual([]);
  });

  it("measures bytes, not characters", () => {
    // 2,000 two-byte characters are 2,000 characters but 4,000 bytes.
    expect(fitsInCookie("é".repeat(2000))).toBe(false);
    expect(fitsInCookie("a".repeat(MAX_COOKIE_VALUE_BYTES))).toBe(true);
  });

  it("refuses an enormous value without splitting it", () => {
    const split = vi.spyOn(String.prototype, "split");

    expect(parseCompletedLessonIds(`v1:${"a,".repeat(1_000_000)}`)).toEqual([]);
    expect(split).not.toHaveBeenCalled();
  });

  describe("a value measured in bytes, not characters", () => {
    const encode = (value: string) => new TextEncoder().encode(value).length;

    it("rejects a multibyte value that is short in characters but over the limit in bytes", () => {
      // 2,016 characters, but 4,015 bytes.
      const raw = `v1:${"é".repeat(1999)},animal-sounds`;

      expect(raw.length).toBeLessThan(MAX_COOKIE_VALUE_BYTES);
      expect(encode(raw)).toBeGreaterThan(MAX_COOKIE_VALUE_BYTES);
      expect(parseCompletedLessonIds(raw)).toEqual([]);
    });

    it("rejects astral characters, which are two characters but four bytes", () => {
      const raw = `v1:${"😀".repeat(900)},animal-sounds`;

      expect(raw.length).toBeLessThan(MAX_COOKIE_VALUE_BYTES);
      expect(encode(raw)).toBeGreaterThan(MAX_COOKIE_VALUE_BYTES);
      expect(parseCompletedLessonIds(raw)).toEqual([]);
    });

    it("accepts a multibyte value of exactly the limit in bytes, keeping only the valid ids", () => {
      const ids = lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES - 3);
      const raw = `${serializeCompletedLessonIds(ids)},é`;

      expect(encode(raw)).toBe(MAX_COOKIE_VALUE_BYTES);
      expect(raw.length).toBe(MAX_COOKIE_VALUE_BYTES - 1);
      expect(parseCompletedLessonIds(raw)).toEqual(ids);
    });

    it("rejects a value one byte over the limit even when its length in characters is exactly the limit", () => {
      const ids = lessonIdsForValueOfLength(MAX_COOKIE_VALUE_BYTES - 3);
      const raw = `${serializeCompletedLessonIds(ids)},éa`;

      expect(raw.length).toBe(MAX_COOKIE_VALUE_BYTES);
      expect(encode(raw)).toBe(MAX_COOKIE_VALUE_BYTES + 1);
      expect(parseCompletedLessonIds(raw)).toEqual([]);
    });

    it("refuses an over-limit multibyte value without splitting it", () => {
      const split = vi.spyOn(String.prototype, "split");

      expect(parseCompletedLessonIds(`v1:${"é".repeat(1999)},animal-sounds`)).toEqual([]);
      expect(split).not.toHaveBeenCalled();
    });
  });

  it("does not drop lessons from a list that fits", () => {
    const ids = Array.from({ length: 300 }, (_, index) => `l${index.toString(36).padStart(3, "0")}`);

    expect(fitsInCookie(serializeCompletedLessonIds(ids))).toBe(true);
    expect(parseCompletedLessonIds(serializeCompletedLessonIds(ids))).toHaveLength(300);
  });
});
