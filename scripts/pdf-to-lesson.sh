#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "Usage: scripts/pdf-to-lesson.sh <pdf_path> <lesson_id> [output_json]" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCHEMA_PATH="${SCRIPT_DIR}/lesson.schema.json"

PDF_DIR="$(cd "$(dirname "$1")" && pwd)"
PDF_PATH="${PDF_DIR}/$(basename "$1")"
LESSON_ID="$2"
WORD_PREFIX="${LESSON_ID/lesson-/l}"
OUTPUT_PATH="${3:-}"
MODEL="${AGY_MODEL:-gemini-4-neon-low}"
PRINT_TIMEOUT="${AGY_TIMEOUT:-180s}"

PROMPT="Read ${PDF_PATH} (all pages as page_image) and extract every vocabulary card in slide order into the Lesson JSON schema.
- Use lesson id '${LESSON_ID}' and extract the lesson title from the deck.
- Word IDs should follow '${WORD_PREFIX}-01', '${WORD_PREFIX}-02', etc.
- Set kanji to null when the word is kana-only (hiragana or katakana); otherwise store the kanji/mixed form.
- Set kana to the full combined reading (for display and furigana).
- Set readings to a non-empty list of accepted kana readings (split slash variants like 'だれ/どなた' into separate items).
- Provide human-readable romaji and the Russian translation in ru."

JSON_OUTPUT="$(
  agy -p "${PROMPT}" \
    --model "${MODEL}" \
    --print-timeout "${PRINT_TIMEOUT}" \
    --json-schema "${SCHEMA_PATH}" \
    --output-format json \
    --add-dir "${PDF_DIR}" \
    --disable-slash-commands \
    | jq '.structured_output'
)"

if [[ -n "${OUTPUT_PATH}" ]]; then
  printf '%s\n' "${JSON_OUTPUT}" > "${OUTPUT_PATH}"
else
  printf '%s\n' "${JSON_OUTPUT}"
fi
