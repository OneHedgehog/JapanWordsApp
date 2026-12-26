# Current Lesson Tracking

- On a fresh install with no practiced words, the Home screen `CURRENT LESSON` hero card and `Current` list badge default to Lesson 1; when an install already has practiced words in an out-of-order uncompleted lesson (e.g. Lesson 13) and no saved selection, Lesson 13 is resolved as `CURRENT LESSON` ahead of untouched Lesson 1.
- Visiting any uncompleted lesson—either tapping the lesson card to practice, tapping `View words ›`, or tapping `Set as current`—updates and persists that lesson as `CURRENT LESSON` across returns to Home and app restarts.
- Reviewing or viewing words of a `100%` `Completed ✓` lesson (e.g. Lesson 1) while an uncompleted lesson (e.g. Lesson 13) is active preserves Lesson 13 as `CURRENT LESSON`.
- Mastering the final word of the current lesson (`100%`) automatically advances `CURRENT LESSON` to the next uncompleted lesson in manifest order (wrapping around when needed, or switching the hero card to `All Lessons Completed ✓` review when every lesson reaches `100%`).
