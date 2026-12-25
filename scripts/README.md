# Scripts

## `pdf-to-lesson.sh`

Converts a Japanese vocabulary flashcard PDF into a `Lesson` JSON file matching `lesson.schema.json` using the signed-in `agy` CLI session (no API key required). Uses `gemini-4-neon-low` by default (override with `AGY_MODEL`).

**Prerequisites:** `agy` (authenticated via `agy login`) and `jq`.

```bash
# Print JSON to stdout
./scripts/pdf-to-lesson.sh "path/to/Слова 1 урока Карточки.pdf" lesson-01

# Or write directly to a file
./scripts/pdf-to-lesson.sh "path/to/Слова 1 урока Карточки.pdf" lesson-01 lesson-01.json
```
