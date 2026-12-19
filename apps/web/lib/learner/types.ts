export type LearnerNavItem = {
  label: string;
  href: string;
};

export type LearnerProfile = {
  id: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
};

export type LearnerWallet = {
  learnerId: string;
  keyBalance: number;
};

export type UnlockableContentType = "theme" | "lesson";

export type ContentUnlock = {
  id: string;
  learnerId: string;
  contentId: string;
  contentType: UnlockableContentType;
  unlockedAt: string;
};

/** The lesson the learner should do next. Derived from lesson state, never stored. */
export type ContinueLearning = {
  catalogue: string;
  catalogueId: string;
  theme: string;
  themeId: string;
  lesson: string;
  lessonId: string;
  progress: number;
  status: "not_started" | "in_progress";
};

export type LearnerOverview = {
  learnerName: string;
  /** `null` when every available lesson is completed. */
  currentLearning: ContinueLearning | null;
  today: {
    completedExercises: number;
    goal: number;
  };
  weekly: {
    completedDays: number;
    targetDays: number;
    streak: number;
  };
  nextUnlock: {
    title: string;
    requirement: string;
  };
};

/** What is stored for the overview. `currentLearning` is derived from lesson state, so it is not stored. */
export type LearnerOverviewRecord = Omit<LearnerOverview, "currentLearning">;

export type LessonCompletionResult = { ok: true } | { error: string; ok: false };
