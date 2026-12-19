# Mock progress state

How the learner's lesson progress works while the data is mocked (issue #70). Issue #71 replaces the storage with real
persistence; nothing here should be treated as the final design.

## Where progress comes from

There is one source of truth: the state of each **lesson**. Everything else is derived from it, so a completion shows up
everywhere without anything being updated by hand.

| Value              | How it is derived                                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lesson state       | The seed state in `lib/catalogue/mock-data.ts`, overridden to `completed` / 100% if the learner has completed the lesson                                                                                     |
| Theme progress     | The average of its published lessons' progress, rounded. It is 0 for a theme with no lessons                                                                                                                 |
| Catalogue progress | The average of its themes' progress, rounded                                                                                                                                                                 |
| Completed themes   | Themes at exactly 100%                                                                                                                                                                                       |
| Continue Learning  | The first lesson in learning order (catalogue, theme, lesson) that is in progress, otherwise the first that has not been started. Completed and locked lessons are never chosen. `null` when nothing is left |

An average is only reported as 100% when every input is 100%. Without that, rounding would turn 99.5 into 100 and mark
something finished that is not.

Not derived from lesson state, and unchanged by this work: the "today" and "weekly goal" activity cards, and the "next
unlock" text. Unlocking is out of scope (see #42).

## When a lesson counts as completed

A lesson is recorded as completed when the player reaches its end and the rule below is met. The rule lives in one
function, `isLessonCompleted` in `lib/learner/lesson-completion-rules.ts`, and its tests are the table of cases.

The player has no skip a learner can choose for no reason. There are two ways to move past an exercise without a
correct answer, and both exist because something went wrong:

| Outcome        | What happened                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `passed`       | The learner answered correctly                                                                                                            |
| `unavailable`  | The exercise could not be shown or checked, because its content is missing or inconsistent. The learner never had the chance to answer it |
| `check_failed` | The learner answered, checking failed, and the learner chose "Skip exercise"                                                              |

**The rule:**

- An unavailable exercise does **not** stop the lesson being completed. The learner never saw it, so it is not held
  against them.
- An exercise skipped because checking failed **does**. The learner moved on without a checked answer.
- At least one exercise must have been **passed**, so a lesson in which nothing could be answered is never completed.

This was decided in review of the #70 pull request. The issues themselves do not say what skipped exercises mean.

### What the completion screen says

It never claims more than was done:

| Situation                            | Heading and text                                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Every exercise passed                | "Lesson complete": you completed all N exercises                                                                              |
| Completed, but some were unavailable | "Lesson complete": you completed P of N exercises, and how many were not available                                            |
| Not completed                        | "End of lesson": what was not available, what was skipped because checking failed, and that the lesson is not marked complete |

Only a completed lesson is recorded.

## Where it is stored

An unsigned, user-bound cookie. Code: `lib/learner/lesson-completion-cookie.ts` (format) and
`lib/learner/lesson-completion.ts` (reading and writing). The server action is `completeLesson` in
`lib/learner/actions.ts`.

|            |                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------- |
| Name       | `ww_progress_<learner id>`, using the id from the signed-in Supabase session                    |
| Value      | `v1:` followed by comma-separated lesson ids, for example `v1:animal-sounds,describing-animals` |
| Attributes | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production                                    |
| Lifetime   | 30 days from the learner's most recent completion. Each completion renews it                    |
| Size       | At most 3,500 bytes, so the whole cookie stays under the 4,096 bytes browsers allow. See below  |

### Size limit

The limit applies in both directions and is never applied by cutting data off:

- A value over 3,500 bytes is rejected before it is split into ids, so an oversized or crafted value costs almost
  nothing to refuse. It is ignored whole, and the learner is treated as having no saved progress.
- A completion that would take the cookie over the limit is checked before writing and refused. Nothing is written, the
  existing cookie is unchanged, and the learner sees that their progress could not be saved. Completing a lesson that is
  already recorded still works.

The mock has about ten lessons, so a real learner never gets near the limit. It exists so that a crafted request cannot
write a cookie the browser would silently drop.

### What the lifetime means for a learner

- Reloading, closing the tab and restarting the server do not lose progress.
- After 30 days with no new completion the cookie expires and the learner is back to the seed state.
- Clearing cookies resets progress. That is the way to reset it while testing.
- Progress is per browser. It does not follow the learner to another browser or device.

### Switching accounts

Each learner has their own cookie, so accounts in the same browser never see each other's progress, and an account
keeps its progress when it signs out and back in. A signed-out visitor sees the seed state. The learner is always taken
from the authenticated session, never from the request.

## Should the cookie be signed?

Not for now. A signature stops the learner editing their own cookie, and the only thing that cookie controls is how
their own progress is displayed. Signing would also need a new server secret provisioned in every environment, including
CI and any deployment, and a missing secret would break the demo. Nothing reads this state to grant anything.

Revisit this if rewards, unlocks or any other value ever depend on it. The format is isolated in one module, so adding a
signature would be a small change.

## Limitations

- **Completion is asserted by the browser.** The server action checks that the learner is signed in and that the lesson
  exists and can be opened, but it cannot check that every exercise was answered. A learner can mark a lesson complete
  by calling the action directly. #71 should derive completion from server-verified attempts.
- The cookie is editable by the learner, as above.
- Starting a lesson is not recorded, so a lesson never becomes "in progress" because of what the learner did.
- Each page that shows progress makes one extra Supabase `getUser` call to find the learner.
- Three placeholder themes have no lessons, so they stay at 0% and overall progress cannot reach 100%.

## Replacing it

#71 should replace `getCompletedLessonIds` and `recordLessonCompletion` with reads and writes against `lesson_progress`.
The derivation rules above, the Continue Learning rule and the `completeLesson` action's contract can stay as they are.
Delete the cookie code then.
