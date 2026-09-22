import type { CefrLevel } from "./types";

export type SavedLesson = {
  ids: number[];
  level: CefrLevel;
  topic: string;
};

function todayKey(profileId: number, courseCode: string) {
  const day = new Date().toISOString().slice(0, 10);
  return `vc_lesson_${profileId}_${courseCode}_${day}`;
}

export function readTodayLesson(profileId: number, courseCode: string): SavedLesson | null {
  try {
    const raw = localStorage.getItem(todayKey(profileId, courseCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedLesson;
    if (!Array.isArray(parsed.ids) || !parsed.ids.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeTodayLesson(profileId: number, courseCode: string, lesson: SavedLesson) {
  localStorage.setItem(todayKey(profileId, courseCode), JSON.stringify(lesson));
}

export function lessonSize(dailyGoal: number) {
  return Math.min(6, Math.max(3, dailyGoal || 6));
}
