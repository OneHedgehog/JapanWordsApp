# Spec Delta

## Purpose

Adds Stage 3 Japanese pronunciation practice where users see a Russian prompt, speak the Japanese word aloud for native `ja-JP` speech-to-text evaluation, hear auto-played TTS pronunciation on feedback, or fall back per-card to Stage 2 kana-IME typing when unable to speak.

## ADDED Requirements

### Requirement: Stage 3 Russian-to-Japanese pronunciation prompt
The system SHALL present `Stage.JapanesePronunciation` words (and `Stage.Mastered` review words) by displaying the Russian translation and a `SpeechInput` control to record and transcribe spoken Japanese in `ja-JP` (requesting up to 5 ASR alternatives), displaying the live recognized speech in Hiragana/Katakana whenever a pure-kana alternative is returned or a recognized kanji form maps to a known vocabulary word (otherwise falling back to the primary transcript). On a final recognition result, the system SHALL stop recognition, evaluate all returned ASR transcript candidates against the target word using `checkSpeechCandidates()` / `checkSpeechAnswer()`, resolve the spoken kana via `resolveSpokenKana()`, automatically play the target Japanese word's `ja-JP` pronunciation via TTS, display feedback with the heard kana transcript, `JapaneseWord` (with speaker button), `romaji`, and—when the answer is incorrect—a character-by-character kana diff (`buildKanaDiff`) highlighting missing (green) and wrong/extra (red strikethrough) characters against the closest expected reading, update and persist progress through the bounded session (`completedCards`, `unresolvedIds`, and 2–3 card re-queue on misses), and show `Finish` when `cardsLeft === 0` (otherwise `Next`). Active recognition MUST stop when leaving the card or screen.

#### Scenario: Pronounce Japanese word accurately
- **WHEN** the user sees `"студент"` on a `Stage.JapanesePronunciation` card, activates speech input, and says `"がくせい"` (transcribed as `"学生"` or `"がくせい"`)
- **THEN** recognition stops, the system displays the spoken kana (`"がくせい"`), marks the answer correct, auto-plays the target word's `ja-JP` TTS, displays the heard kana and `JapaneseWord` with speaker button and romaji, increments `completedCards`, and advances the word's streak (promoting to `Stage.Mastered` on the second consecutive correct answer)

#### Scenario: Pronounce word with optional bracketed kanji
- **WHEN** the user speaks `"たいへん"` for `大変[な]` (transcribed as `"大変"` or `"たいへん"`)
- **THEN** the system evaluates the spoken answer as correct and displays `"たいへん"` as the heard kana

#### Scenario: Pronounce Japanese word incorrectly
- **WHEN** the user speaks a word whose transcript candidates do not match the word's accepted kanji or kana forms (for example `"せんせ"` instead of `"せんせい"`)
- **THEN** recognition stops, the system marks the answer incorrect, auto-plays the target word's `ja-JP` TTS, displays the heard kana (`"せんせ"`), shows the expected `JapaneseWord` (with speaker button) and romaji, renders a character-by-character kana diff highlighting missing characters (green) and wrong/extra characters (red strikethrough) against the closest expected reading, resets the streak (demoting `Stage.JapanesePronunciation` to `Stage.RomajiTyping`, or `Stage.Mastered` to `Stage.JapanesePronunciation`, on two consecutive misses), adds the word to `unresolvedIds`, and re-queues it 2–3 cards later

### Requirement: Non-penalizing typing fallback when unable to speak
The system SHALL provide a `"Can't speak now (type instead)"` control on `Stage.JapanesePronunciation` and `Stage.Mastered` cards that stops any active speech recognition and switches the current card to the full Stage 2 typing input (live `あ`/`ア` kana IME, trailing `n`/`N` finalization, `checkRomajiAnswer()`, character-level kana diff on incorrect answer, and auto-play `ja-JP` feedback TTS) without demoting or penalizing the word's stage or streak, resetting automatically on the next card.

#### Scenario: Use typing fallback in a quiet environment
- **WHEN** the user taps `"Can't speak now (type instead)"` on a `Stage.JapanesePronunciation` card and submits the correct romaji/kana
- **THEN** any active speech recognition stops, the card is evaluated using Stage 2 romaji/kana matching with normal feedback and auto-play TTS, progress updates normally without demoting the word from `Stage.JapanesePronunciation`, and the next card defaults back to speech input

#### Scenario: Graceful fallback when native speech module is unavailable
- **WHEN** the app runs in an environment without the native `ExpoSpeechRecognition` module (such as Expo Go)
- **THEN** the app does not crash on startup and Stage 3 cards display a notice that an Expo Dev Build is required alongside the `"Can't speak now (type instead)"` fallback button
