import { getAllThemes, getCatalogues } from "../catalogue/service";
import {
  computeCatalogueProgress,
  computeOverallProgress,
  getComputedTodaysProgress,
  getComputedWeeklyGoal,
} from "./mock-progress-data";
import type { CatalogueProgress, OverallProgress, TodaysProgress, WeeklyGoal } from "./types";

export async function getOverallProgress(): Promise<OverallProgress> {
  return computeOverallProgress(await getAllThemes());
}

export async function getTodaysProgress(): Promise<TodaysProgress> {
  return getComputedTodaysProgress();
}

export async function getWeeklyGoal(): Promise<WeeklyGoal> {
  return getComputedWeeklyGoal();
}

export async function getCatalogueProgress(): Promise<CatalogueProgress[]> {
  return computeCatalogueProgress(await getCatalogues(), await getAllThemes());
}
