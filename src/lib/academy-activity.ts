import { useSyncExternalStore } from "react";

export type LessonActivity = {
  lessonId: string;
  title: string;
  open: boolean;
  answered: number;
  total: number;
  lastScore: number | null;
  lastPassed: boolean | null;
  updatedAt: number;
};

type AcademyActivityState = {
  lessons: Record<string, LessonActivity>;
  currentLessonId: string | null;
};

const EMPTY_STATE: AcademyActivityState = { lessons: {}, currentLessonId: null };
let state = EMPTY_STATE;
const listeners = new Set<() => void>();

function emit(next: AcademyActivityState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function updateLesson(
  lessonId: string,
  title: string,
  total: number,
  patch: Partial<LessonActivity>,
) {
  const previous = state.lessons[lessonId] ?? {
    lessonId,
    title,
    open: false,
    answered: 0,
    total,
    lastScore: null,
    lastPassed: null,
    updatedAt: Date.now(),
  };
  emit({
    currentLessonId: lessonId,
    lessons: {
      ...state.lessons,
      [lessonId]: { ...previous, ...patch, title, total, updatedAt: Date.now() },
    },
  });
}

export function markLessonOpen(lessonId: string, title: string, total: number, open: boolean) {
  updateLesson(lessonId, title, total, { open });
}

export function markQuizAnswered(lessonId: string, title: string, answered: number, total: number) {
  updateLesson(lessonId, title, total, { answered });
}

export function markQuizSubmitted(
  lessonId: string,
  title: string,
  score: number,
  total: number,
  passed: boolean,
) {
  updateLesson(lessonId, title, total, {
    answered: total,
    lastScore: score,
    lastPassed: passed,
  });
}

export function resetAcademyActivity() {
  emit(EMPTY_STATE);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAcademyActivity() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY_STATE);
}