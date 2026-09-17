# Live Academy dashboard

## What will change

- Add a live dashboard at the top of Academy showing overall completion, current lesson activity, quiz answers completed, latest score, and saved status.
- Update dashboard figures immediately while a learner opens readings, answers questions, submits quizzes, passes lessons, or resets progress.
- Keep quiz results account-backed so scores, progress, and leaderboard rank still return after reloads and on other devices.
- Refresh the leaderboard after a quiz result is saved, without requiring a page reload.
- Preserve signed-out behavior: learners can read and answer locally, while the dashboard clearly marks that account saving requires sign-in.

## Technical details

- Introduce one shared Academy activity store for lesson-open state, reading completion, answered-question counts, submission state, and latest result.
- Connect each lesson card to that store and derive the dashboard from the existing curriculum plus the existing account progress store.
- Keep optimistic progress updates, but expose saving/saved/error status so the dashboard never claims an unsaved result is persisted.
- Trigger a leaderboard refresh only after a successful account save.
- Use the existing design tokens, accessible progress semantics, and fluid layouts from 320px upward.

## Verification

- Open a lesson, answer questions, submit the quiz, and confirm every dashboard value updates immediately.
- Reload and confirm saved score/completion reappear from the learner account.
- Confirm reset updates lessons, dashboard, floating button, and leaderboard consistently.
- Check Academy at 360px and desktop widths with no horizontal overflow or console errors.
