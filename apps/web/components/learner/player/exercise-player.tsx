"use client";

import { ArrowRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ExerciseStage, exerciseTypeLabels } from "@/components/learner/player/exercise-stage";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { LessonType } from "@/lib/catalogue/types";
import type { ExerciseResponse } from "@/lib/learning/response";
import type { Exercise, ExercisePresentation } from "@/lib/learning/types";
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

function ExitLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className={cn(buttonVariants({ variant: "outline" }))} href={href}>
      {label}
    </Link>
  );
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
 * Progression is internal state (no route per exercise). Reaching `exercises.length` means every exercise has been
 * passed and the player shows its completion transition.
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
  // The learner's response to the current exercise. Evaluation of it is not part of the renderers.
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousPosition = useRef(position);

  // Move focus to the new heading when the learner advances so keyboard and screen reader users keep their place.
  useEffect(() => {
    if (previousPosition.current !== position) {
      previousPosition.current = position;
      headingRef.current?.focus();
    }
  }, [position]);

  const total = exercises.length;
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
    // Transition point: the full completion experience (summary, progress update) builds on this state.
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
            Lesson complete
          </h2>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            You have worked through all {total} {total === 1 ? "exercise" : "exercises"} in this lesson.
          </p>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3">
          <ExitLink href={exitHref} label={exitLabel} />
          <Button
            onClick={() => {
              setResponse(null);
              setPosition(0);
            }}
            variant="ghost"
          >
            Replay lesson
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const isLast = position === total - 1;

  return (
    <Card>
      <CardHeader className="space-y-4">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{lessonLabel}</p>
        <PositionIndicator current={position + 1} exercises={exercises} />
      </CardHeader>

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
          exercise={exercise}
          key={exercise.id}
          onResponseChange={setResponse}
          presentation={
            presentations.find(
              (candidate) => candidate.exerciseId === exercise.id && candidate.type === exercise.type,
            ) ?? null
          }
          response={response}
        />

        <div aria-live="polite" className="min-h-12 border border-border p-3 text-sm text-muted-foreground">
          Feedback appears here after you check your answer.
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap justify-between gap-3">
        <ExitLink href={exitHref} label={exitLabel} />
        <Button
          onClick={() => {
            setResponse(null);
            setPosition((current) => current + 1);
          }}
        >
          {isLast ? "Finish lesson" : "Next exercise"}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  );
}
