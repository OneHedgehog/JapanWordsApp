# Spec Delta

## MODIFIED Requirements

### Requirement: Per-word stage progression and demotion
The system SHALL track each word independently across the `Stage` enum (`Stage.MultipleChoice = 1`, `Stage.RomajiTyping = 2`, `Stage.JapanesePronunciation = 3`, `Stage.Mastered = 4`), stepping through the ordered `PRACTICE_STAGES` list (`[Stage.MultipleChoice, Stage.RomajiTyping, Stage.JapanesePronunciation]`) using named constants (`PROMOTION_STREAK = 2`, `DEMOTION_MISS_STREAK = 2`). Two consecutive correct answers MUST promote a word to the next stage in `PRACTICE_STAGES`—or to `Stage.Mastered` after the final active practice stage (`Stage.JapanesePronunciation`)—and reset its streak and miss streak. A wrong answer MUST reset its streak to zero; two consecutive wrong answers MUST demote a word to the previous stage in `PRACTICE_STAGES` (including demoting `Stage.Mastered` back to `Stage.JapanesePronunciation`), floored at `PRACTICE_STAGES[0]` (`Stage.MultipleChoice`), and reset its miss streak.

#### Scenario: Promote word from Stage 2 to Stage 3 after two consecutive correct answers
- **WHEN** a word at `Stage.RomajiTyping` with a streak of 1 is answered correctly
- **THEN** the word advances to `Stage.JapanesePronunciation` with streak 0 and miss streak 0

#### Scenario: Mark word mastered from final active practice stage
- **WHEN** a word at `Stage.JapanesePronunciation` with a streak of 1 is answered correctly
- **THEN** the word advances to `Stage.Mastered` with streak 0 and miss streak 0

#### Scenario: Demote mastered word during review after two consecutive misses
- **WHEN** a word at `Stage.Mastered` with a miss streak of 1 is answered incorrectly during review
- **THEN** the word demotes to `Stage.JapanesePronunciation` with streak 0, miss streak 0, and `introduced: true` so it can be re-learned

#### Scenario: Preserve introduced flag when demoted back to Stage 1
- **WHEN** a word at `Stage.RomajiTyping` is answered incorrectly twice in a row (or a word at `Stage.MultipleChoice` is answered incorrectly twice in a row)
- **THEN** `recordAnswer` returns `Stage.MultipleChoice` with streak 0, miss streak 0, and `introduced: true` so the word is not re-introduced as a `New Word` card

### Requirement: Japanese speech transcript evaluation
The system SHALL accept a Japanese speech-to-text transcript when, after stripping punctuation and whitespace, it matches the word's kanji form (with optional `[...]` bracketed segments either included or omitted) or any of its accepted kana readings, SHALL provide a helper (`checkSpeechCandidates`) to evaluate a list of ASR transcript candidates as correct when any candidate matches, and SHALL provide a helper (`resolveSpokenKana`) that resolves ASR transcript candidates to Hiragana/Katakana for display and character-level diffing (preferring a matched word's kana reading, a pure-kana ASR alternative, or a known deck word's kana reading before falling back to the primary transcript).

#### Scenario: Match spoken kanji or kana transcript
- **WHEN** speech recognition returns `先生` or `せんせい` for `先生`
- **THEN** the system evaluates the spoken answer as correct

#### Scenario: Match optional bracketed kanji transcript
- **WHEN** speech recognition returns `大変` or `大変な` for `大変[な]`, or `散歩します` or `公園を散歩します` for `[公園を〜]散歩します`
- **THEN** the system evaluates the spoken answer as correct

#### Scenario: Accept when any ASR candidate matches
- **WHEN** speech recognition returns multiple candidates where the second candidate matches an accepted reading or kanji form
- **THEN** `checkSpeechCandidates` evaluates the spoken answer as correct

#### Scenario: Resolve spoken candidates to kana for display and diffing
- **WHEN** speech recognition returns `["学生", "がくせい"]` or `["先生"]` (where `先生` is in the loaded vocabulary pool)
- **THEN** `resolveSpokenKana` returns `"がくせい"` or `"せんせい"` respectively

### Requirement: Character-level kana answer diff
The system SHALL compute a character-level kana diff (`buildKanaDiff`) between a user's submitted Stage 2 or spoken Stage 3 answer and the closest accepted reading of the target word (by edit distance, ignoring punctuation and whitespace and using normalized kana comparison), classifying each character as `match`, `missing` (present in the expected reading but omitted by the user), or `extra` (provided by the user but not matching the expected reading).

#### Scenario: Diff a mispronounced spoken kana transcript
- **WHEN** the user speaks `"せんせ。"` for `先生` (reading `せんせい`)
- **THEN** `buildKanaDiff` ignores punctuation and returns `せ`, `ん`, `せ` as `match` and `い` as `missing`

### Requirement: Remaining mastery step calculation
The system SHALL calculate the remaining consecutive correct answers required for a word (and summed across a deck) to reach `Stage.Mastered` across `PRACTICE_STAGES`, returning `0` for `Stage.Mastered` words.

#### Scenario: Compute remaining steps for unmastered and mastered words
- **WHEN** `PRACTICE_STAGES` has 3 stages (`Choice`, `Romaji`, `Pronunciation`) with `PROMOTION_STREAK = 2`
- **THEN** an untouched `Stage.MultipleChoice` word requires `6` steps, a `Stage.JapanesePronunciation` word with streak `1` requires `1` step, and a `Stage.Mastered` word requires `0` steps

### Requirement: Per-word mastery percentage calculation
The system SHALL compute each word's mastery percentage (`0` to `100`, rounded to the nearest integer) from `PRACTICE_STAGES`, `PROMOTION_STREAK`, and `remainingStepsForWord`, returning `100` for `Stage.Mastered` words.

#### Scenario: Compute mastery percentage across stages and streaks
- **WHEN** `PRACTICE_STAGES` has 3 stages (`Choice`, `Romaji`, `Pronunciation`) with `PROMOTION_STREAK = 2`
- **THEN** an untouched `Stage.MultipleChoice` word returns `0%`, `Stage.MultipleChoice` with streak `1` returns `17%`, `Stage.RomajiTyping` with streak `0` returns `33%`, `Stage.RomajiTyping` with streak `1` returns `50%`, `Stage.JapanesePronunciation` with streak `0` returns `67%`, `Stage.JapanesePronunciation` with streak `1` returns `83%`, and `Stage.Mastered` returns `100%`

### Requirement: Demote mastered distractor on mistaken selection
The system SHALL immediately demote a `Stage.Mastered` word back to the final active stage in `PRACTICE_STAGES` (`Stage.JapanesePronunciation`) with `streak: 0`, `missStreak: 0`, and `introduced: true` when the user wrongly selects that word as a multiple-choice distractor for another word, returning it to the unmastered active deck without re-introducing it. Non-mastered distractors SHALL remain unchanged when selected by mistake.

#### Scenario: Demote mastered distractor immediately on wrong selection
- **WHEN** a `Stage.Mastered` word is evaluated for demotion after being wrongly selected as a Stage 1 distractor
- **THEN** its progress transitions to `Stage.JapanesePronunciation` with `streak: 0`, `missStreak: 0`, and `introduced: true`, and the scheduler treats it as a started unmastered word
