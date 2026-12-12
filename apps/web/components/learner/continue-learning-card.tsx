import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ContinueLearning } from "@/lib/learner/types";

const LINK_CLASS =
  "inline-flex h-10 items-center justify-center gap-1.5 bg-primary px-6 text-xs font-semibold tracking-widest text-primary-foreground uppercase transition-all hover:bg-primary/80 focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none";

/** The lesson to do next, or a way to find more when there is nothing left to continue. */
export function ContinueLearningCard({ continueLearning }: { continueLearning: ContinueLearning | null }) {
  if (!continueLearning) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>You&apos;re all caught up</CardTitle>
          <CardDescription>Every lesson you can open is complete.</CardDescription>
        </CardHeader>
        <CardContent>
          <Link className={LINK_CLASS} href="/protected/learner/catalogue">
            Explore catalogues <ArrowRightIcon size={16} />
          </Link>
        </CardContent>
      </Card>
    );
  }

  const { catalogue, catalogueId, lesson, lessonId, progress, theme, themeId } = continueLearning;

  return (
    <Card>
      <CardHeader>
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{catalogue}</p>
        <CardTitle>{theme}</CardTitle>
        <CardDescription>{lesson}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Lesson progress</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div
            aria-label={`${progress}% complete`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress}
            className="h-2 bg-muted"
            role="progressbar"
          >
            <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <Link
          className={LINK_CLASS}
          href={`/protected/learner/catalogue/${catalogueId}/theme/${themeId}/lesson/${lessonId}`}
        >
          Continue <ArrowRightIcon size={16} />
        </Link>
      </CardContent>
    </Card>
  );
}
