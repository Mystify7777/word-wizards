import { ArrowRightIcon, CheckCircleIcon, LockKeyIcon, PlayCircleIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ExercisePlayer } from "@/components/learner/player/exercise-player";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCatalogueById, getLearnerLessonById, getThemeById } from "@/lib/catalogue/service";
import { getExercisePresentationsByLessonId, getExercisesByLessonId } from "@/lib/learning/service";

export default async function LessonPage({
  params,
}: PageProps<"/protected/learner/catalogue/[catalogueId]/theme/[themeId]/lesson/[lessonId]">) {
  const { catalogueId, themeId, lessonId } = await params;
  const [catalogue, theme, lesson] = await Promise.all([
    getCatalogueById(catalogueId),
    getThemeById(catalogueId, themeId),
    getLearnerLessonById(catalogueId, themeId, lessonId),
  ]);

  if (!catalogue || !theme || !lesson) {
    notFound();
  }

  if (lesson.availability === "locked") {
    return (
      <div className="mx-auto max-w-2xl space-y-8">
        <section className="space-y-3">
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase transition-colors hover:text-foreground"
            href={`/protected/learner/catalogue/${catalogue.id}/theme/${theme.id}`}
          >
            <ArrowRightIcon className="rotate-180" size={14} />
            {theme.name}
          </Link>
          <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">Lesson</p>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{lesson.title}</h1>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LockKeyIcon size={20} />
              Lesson locked
            </CardTitle>
            <CardDescription>
              This lesson is represented in the mock learner data but is not available yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              className="inline-flex h-10 items-center justify-center gap-1.5 border border-border px-6 text-xs font-semibold tracking-widest uppercase transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
              href={`/protected/learner/catalogue/${catalogue.id}/theme/${theme.id}`}
            >
              Back to lessons
              <ArrowRightIcon className="rotate-180" size={15} />
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [exercises, presentations] = await Promise.all([
    getExercisesByLessonId(lesson.id),
    getExercisePresentationsByLessonId(lesson.id),
  ]);
  const themeHref = `/protected/learner/catalogue/${catalogue.id}/theme/${theme.id}`;

  const progressLabel =
    lesson.progress.status === "completed"
      ? "Completed"
      : lesson.progress.status === "in_progress"
        ? "In progress"
        : "Not started";

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <section className="space-y-3">
        <Link
          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase transition-colors hover:text-foreground"
          href={themeHref}
        >
          <ArrowRightIcon className="rotate-180" size={14} />
          {theme.name}
        </Link>
        <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
          {lesson.type} {lesson.order}
        </p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-xl text-muted-foreground">{lesson.description}</p>
        <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          {lesson.progress.status === "completed" ? (
            <CheckCircleIcon className="text-primary" size={18} />
          ) : (
            <PlayCircleIcon className="text-primary" size={18} />
          )}
          {progressLabel} · {lesson.progress.progress}%
        </p>
      </section>

      <ExercisePlayer
        exercises={exercises}
        exitHref={themeHref}
        exitLabel="Back to lessons"
        lessonTitle={lesson.title}
        lessonType={lesson.type}
        presentations={presentations}
      />
    </div>
  );
}
