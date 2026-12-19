"use client";

import { ArrowRightIcon, CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { ExerciseStage, exerciseTypeLabels } from "@/components/learner/player/exercise-stage";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { LessonType } from "@/lib/catalogue/types";
import { completeLesson } from "@/lib/learner/actions";
import {
  type ExerciseOutcomes,
  isLessonCompleted,
  NO_OUTCOMES,
  type SkipReason,
} from "@/lib/learner/lesson-completion-rules";
import { checkExercise } from "@/lib/learning/actions";
import type { ExerciseResponse } from "@/lib/learning/response";
import type { Exercise, ExerciseEvaluation, ExercisePresentation } from "@/lib/learning/types";
import { cn } from "@/lib/utils";

type ExercisePlayerProps = {
  /** The lesson's exercises, already ordered and filtered by the learning service. */
  exercises: Exercise[];
  /** Where the learner lands when they leave the player. */
  exitHref: string;
  exitLabel: string;
  lessonTitle: string;
  lessonType: LessonType;
  /** Presentation data for the exercises. Exercises without an entry render as unavailable. */
  presentations: ExercisePresentation[];
};

function ExitLink({
  href,
  label,
  variant = "outline",
}: {
  href: string;
  label: string;
  variant?: "default" | "outline";
}) {
  return (
    <Link className={cn(buttonVariants({ variant }))} href={href}>
      {label}
    </Link>
  );
}

function describeUnavailable(count: number): string {
  return `${count} ${count === 1 ? "exercise was" : "exercises were"} not available.`;
}

/** What happened in the lesson, in words, for the end-of-lesson screen. It never claims more than was done. */
function describeOutcome(outcomes: ExerciseOutcomes, total: number): string {
  if (isLessonCompleted(outcomes)) {
    if (outcomes.passed === total) {
      return `You completed all ${total} ${total === 1 ? "exercise" : "exercises"} in this lesson.`;
    }

    // Completed, but some exercises could not be shown, so not every exercise was done.
    return `You completed ${outcomes.passed} of ${total} exercises. ${describeUnavailable(outcomes.unavailable)}`;
  }

  const sentences = ["You reached the end of this lesson."];

  if (outcomes.unavailable > 0) {
    sentences.push(describeUnavailable(outcomes.unavailable));
  }

  if (outcomes.check_failed > 0) {
    sentences.push(
      `You skipped ${outcomes.check_failed} ${outcomes.check_failed === 1 ? "exercise" : "exercises"} because checking failed.`,
    );
  }

  sentences.push("The lesson is not marked complete.");

  return sentences.join(" ");
}

function PositionIndicator({ current, exercises }: { current: number; exercises: Exercise[] }) {
  const total = exercises.length;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        Exercise {current} of {total}
      </p>
      <div
        aria-label="Exercise position"
        aria-valuemax={total}
        aria-valuemin={1}
        aria-valuenow={current}
        aria-valuetext={`Exercise ${current} of ${total}`}
        className="flex gap-1"
        role="progressbar"
      >
        {exercises.map((exercise, index) => (
          <div className={cn("h-1.5 flex-1", index < current ? "bg-primary" : "bg-muted")} key={exercise.id} />
        ))}
      </div>
    </div>
  );
}

/**
 * Hosts a lesson's exercises as one continuous experience.
 *
 * Progression is internal state (no route per exercise). For each exercise the learner responds, checks the answer,
 * and sees feedback. A correct answer unlocks the next exercise; an incorrect one offers a retry. Reaching
 * `exercises.length` means every exercise has been passed and the player shows its completion state.
 */
export function ExercisePlayer({
  exercises,
  exitHref,
  exitLabel,
  lessonTitle,
  lessonType,
  presentations,
}: ExercisePlayerProps) {
  const [position, setPosition] = useState(0);
  // Everything below describes the current exercise and is cleared when the learner moves on.
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const [evaluation, setEvaluation] = useState<ExerciseEvaluation | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  // How many exercises the learner moved past without a correct answer, so the completion state can be honest.
  const [outcomes, setOutcomes] = useState<ExerciseOutcomes>(NO_OUTCOMES);
  // Whether the finished lesson has been recorded as completed. Only a lesson the rules count as completed is recorded.
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const focusKey = `${position}:${retryCount}`;
  const previousFocusKey = useRef(focusKey);

  // Move focus to the heading when the learner advances or retries so keyboard and screen reader users keep their
  // place.
  useEffect(() => {
    if (previousFocusKey.current !== focusKey) {
      previousFocusKey.current = focusKey;
      headingRef.current?.focus();
    }
  }, [focusKey]);

  // Move focus to the feedback when a result arrives so it is read out; the next Tab reaches the follow-up action.
  useEffect(() => {
    if (evaluation) {
      feedbackRef.current?.focus();
    }
  }, [evaluation]);

  async function saveCompletion() {
    const lessonId = exercises[0]?.lessonId;

    if (!lessonId) {
      return;
    }

    setSaveState("saving");

    try {
      const result = await completeLesson({ lessonId });

      setSaveState(result.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }

  function resetExerciseState() {
    setResponse(null);
    setEvaluation(null);
    setCheckError(null);
    setIsChecking(false);
  }

  const total = exercises.length;
  const lessonCompleted = isLessonCompleted(outcomes);
  const lessonLabel = `${lessonType === "lab" ? "Lab" : "Tutorial"} · ${lessonTitle}`;

  if (total === 0) {
    return (
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{lessonLabel}</p>
          <h2 className="font-heading text-xl font-semibold">No exercises yet</h2>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">This lesson does not have any published exercises.</p>
        </CardContent>
        <CardFooter>
          <ExitLink href={exitHref} label={exitLabel} />
        </CardFooter>
      </Card>
    );
  }

  const isFinished = position >= total;
  const exercise = isFinished ? null : exercises[position];

  if (isFinished || !exercise) {
    return (
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{lessonLabel}</p>
          <h2
            className="flex items-center gap-2 font-heading text-xl font-semibold outline-none"
            ref={headingRef}
            tabIndex={-1}
          >
            <CheckCircleIcon className="text-primary" size={22} weight="duotone" />
            {lessonCompleted ? "Lesson complete" : "End of lesson"}
          </h2>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">{describeOutcome(outcomes, total)}</p>
          <p aria-live="polite" className="text-sm font-medium" role="status">
            {saveState === "saving" ? "Saving your progress…" : null}
            {saveState === "saved" ? "Progress saved." : null}
            {saveState === "error" ? "We couldn't save your progress." : null}
          </p>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3">
          <ExitLink href={exitHref} label={exitLabel} variant="default" />
          <div className="flex flex-wrap gap-2">
            {saveState === "error" ? (
              <Button key="retry-save" onClick={() => void saveCompletion()} type="button" variant="outline">
                Try saving again
              </Button>
            ) : null}
            <Button
              disabled={saveState === "saving"}
              key="replay"
              onClick={() => {
                resetExerciseState();
                setOutcomes(NO_OUTCOMES);
                setSaveState("idle");
                setPosition(0);
              }}
              variant="ghost"
            >
              Replay lesson
            </Button>
          </div>
        </CardFooter>
      </Card>
    );
  }

  const presentation =
    presentations.find((candidate) => candidate.exerciseId === exercise.id && candidate.type === exercise.type) ?? null;
  const isLast = position === total - 1;
  const hasResult = evaluation !== null;

  async function handleCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!(exercise && presentation && response) || isChecking || hasResult) {
      return;
    }

    setIsChecking(true);
    setCheckError(null);

    try {
      const result = await checkExercise({ exerciseId: exercise.id, lessonId: exercise.lessonId, response });

      if (result.ok) {
        setEvaluation(result.evaluation);
      } else {
        setCheckError(result.error);
      }
    } catch {
      setCheckError("We couldn't check your answer. Please try again.");
    } finally {
      setIsChecking(false);
    }
  }

  function advance(reason: SkipReason | null) {
    // Moving on without a reason means the learner answered correctly.
    const afterThis = reason
      ? { ...outcomes, [reason]: outcomes[reason] + 1 }
      : { ...outcomes, passed: outcomes.passed + 1 };

    setOutcomes(afterThis);
    resetExerciseState();
    setPosition((current) => current + 1);

    // Reaching the end records the lesson as completed if the rules say it counts as completed.
    if (isLast && isLessonCompleted(afterThis)) {
      void saveCompletion();
    }
  }

  function handleRetry() {
    // Keep the learner's response so they can adjust it rather than start over.
    setEvaluation(null);
    setCheckError(null);
    setRetryCount((current) => current + 1);
  }

  return (
    <Card>
      <CardHeader className="space-y-4">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{lessonLabel}</p>
        <PositionIndicator current={position + 1} exercises={exercises} />
      </CardHeader>

      <form className="contents" noValidate onSubmit={handleCheck}>
        <CardContent className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-widest text-primary uppercase">
              {exerciseTypeLabels[exercise.type]}
            </p>
            <h2 className="font-heading text-xl font-semibold outline-none" ref={headingRef} tabIndex={-1}>
              {exercise.title}
            </h2>
          </div>

          <ExerciseStage
            disabled={isChecking || hasResult}
            exercise={exercise}
            key={exercise.id}
            onResponseChange={setResponse}
            presentation={presentation}
            response={response}
          />

          <div
            aria-label="Feedback"
            aria-live="polite"
            className={cn(
              "min-h-12 space-y-1 border p-3 text-sm outline-none",
              evaluation?.correct && "border-primary bg-primary/5",
              evaluation && !evaluation.correct && "border-destructive/60 bg-destructive/5",
              !evaluation && "border-border text-muted-foreground",
            )}
            ref={feedbackRef}
            role="status"
            tabIndex={-1}
          >
            {evaluation ? (
              <>
                <p className="flex items-center gap-2 font-semibold">
                  {evaluation.correct ? (
                    <CheckCircleIcon className="text-primary" size={18} weight="fill" />
                  ) : (
                    <XCircleIcon className="text-destructive" size={18} weight="fill" />
                  )}
                  {evaluation.correct ? "Correct" : "Not quite"}
                </p>
                {evaluation.correct ? null : (
                  <p>
                    Expected answer: <strong>{evaluation.expected}</strong>
                  </p>
                )}
                <p className="text-muted-foreground">{evaluation.explanation}</p>
              </>
            ) : isChecking ? (
              "Checking your answer…"
            ) : checkError ? (
              checkError
            ) : presentation ? (
              "Check your answer to see feedback."
            ) : null}
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap justify-between gap-3">
          <ExitLink href={exitHref} label={exitLabel} />
          {/* Each action has its own key so React never turns one button into another mid-click. */}
          {evaluation?.correct || !presentation ? (
            <Button key="next" onClick={() => advance(evaluation?.correct ? null : "unavailable")} type="button">
              {isLast ? "Finish lesson" : "Next exercise"}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          ) : evaluation ? (
            <Button key="retry" onClick={handleRetry} type="button">
              Try again
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {/* If checking keeps failing, the learner can move on instead of being stuck. */}
              {checkError && !isChecking ? (
                <Button key="skip" onClick={() => advance("check_failed")} type="button" variant="ghost">
                  Skip exercise
                </Button>
              ) : null}
              <Button disabled={!response || isChecking} key="check" type="submit">
                {isChecking ? "Checking…" : "Check answer"}
              </Button>
            </div>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}
