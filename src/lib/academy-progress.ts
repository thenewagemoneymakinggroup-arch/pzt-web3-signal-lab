import { useCallback, useEffect, useState } from "react";
import { listAcademyProgress, recordLessonResult, resetAcademyProgress } from "@/lib/academy.functions";
import { LESSON_COUNT } from "@/lib/academy/curriculum";
import { supabase } from "@/integrations/supabase/client";
import {
  markProgressSaveError,
  markProgressSaved,
  markProgressSaving,
  resetAcademyActivity,
} from "@/lib/academy-activity";

export type LessonRecord = {
  lessonId: string;
  completed: boolean;
  score: number;
  total: number;
  updatedAt: number;
};

type State = {
  records: Record<string, LessonRecord>;
  loading: boolean;
  /** Set when progress could not be read (for example when signed out). */
  error: string;
  loaded: boolean;
};

/**
 * One shared copy of Academy progress for the whole app, so the Academy page and
 * the floating Academy button always show the same completion figure without
 * each fetching separately.
 */
let state: State = { records: {}, loading: false, error: "", loaded: false };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

async function load(force = false) {
  if (state.loading) return;
  if (state.loaded && !force) return;
  set({ loading: true, error: "" });
  try {
    // Progress lives on the account, so skip the request entirely when nobody
    // is signed in rather than letting the protected call fail.
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      set({
        records: {},
        loading: false,
        loaded: true,
        error: "Sign in to record and keep your lesson results.",
      });
      return;
    }
    const rows = await listAcademyProgress();
    const records: Record<string, LessonRecord> = {};
    for (const row of rows) records[row.lessonId] = row;
    set({ records, loading: false, loaded: true, error: "" });
  } catch {
    set({
      loading: false,
      loaded: true,
      error: "Your progress could not be loaded. Sign in to record and keep lesson results.",
    });
  }
}

/**
 * Reads and records Academy lesson progress against the signed-in account.
 * Results come from real quiz attempts only.
 */
export function useAcademyProgress() {
  const [snapshot, setSnapshot] = useState(state);
  // Server-rendered markup cannot know the signed-in user's progress, so the
  // first client render must match it exactly before any state is shown.
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    const listener = () => setSnapshot(state);
    listeners.add(listener);
    setSnapshot(state);
    void load();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const save = useCallback(
    async (lessonId: string, score: number, total: number, completed: boolean) => {
      // Keep the best recorded attempt for a lesson.
      const existing = state.records[lessonId];
      const bestScore = existing ? Math.max(existing.score, score) : score;
      const nextCompleted = completed || existing?.completed === true;
      set({
        records: {
          ...state.records,
          [lessonId]: {
            lessonId,
            score: bestScore,
            total,
            completed: nextCompleted,
            updatedAt: Date.now(),
          },
        },
      });
      markProgressSaving();
      try {
        const { data: session } = await supabase.auth.getSession();
        if (!session.session) {
          markProgressSaveError();
          set({ error: "Sign in to record and keep your lesson results." });
          return false;
        }
        await recordLessonResult({
          data: { lessonId, score: bestScore, total, completed: nextCompleted },
        });
        markProgressSaved();
        return true;
      } catch {
        markProgressSaveError();
        set({ error: "That result could not be saved. Sign in and try the quiz again." });
        return false;
      }
    },
    [],
  );

  const reset = useCallback(async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) {
        set({ error: "Sign in to record and keep your lesson results." });
        return false;
      }
      await resetAcademyProgress();
      set({ records: {}, error: "" });
      resetAcademyActivity();
      return true;
    } catch {
      set({ error: "Progress could not be reset. Please try again." });
      return false;
    }
  }, []);

  const completedCount = hydrated
    ? Object.values(snapshot.records).filter((r) => r.completed).length
    : 0;

  return {
    records: hydrated ? snapshot.records : {},
    hydrated,
    loading: !hydrated || snapshot.loading,
    error: hydrated ? snapshot.error : "",
    completedCount,
    lessonCount: LESSON_COUNT,
    percent: LESSON_COUNT === 0 ? 0 : Math.round((completedCount / LESSON_COUNT) * 100),
    save,
    reset,
    reload: () => load(true),
  };
}
