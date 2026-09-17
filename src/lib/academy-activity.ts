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
  saveStatus: "idle" | "saving" | "saved" | "error";
  savedAt: number | null;
  revision: number;
};

const EMPTY_STATE: AcademyActivityState = {
  lessons: {},
  currentLessonId: null,
  saveStatus: "idle",
  savedAt: null,
  revision: 0,
};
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
    ...state,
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
  emit({ ...EMPTY_STATE, revision: state.revision + 1 });
}

export function markProgressSaving() {
  emit({ ...state, saveStatus: "saving" });
}

export function markProgressSaved() {
  emit({
    ...state,
    saveStatus: "saved",
    savedAt: Date.now(),
    revision: state.revision + 1,
  });
}

export function markProgressSaveError() {
  emit({ ...state, saveStatus: "error" });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAcademyActivity() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY_STATE);
}