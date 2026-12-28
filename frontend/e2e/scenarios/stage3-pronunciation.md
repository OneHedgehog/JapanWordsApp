# Stage 3: Japanese Pronunciation

- Speaking a word in Japanese (`🎤 Speak`) renders the spoken hiragana/katakana live, marks an accurate pronunciation correct, auto-plays Japanese TTS feedback, and advances the word's streak (promoting to `Mastered` after 2 consecutive correct answers).
- Speaking an incorrect or partial pronunciation (e.g. `せんせ` for `先生` / `せんせい`) shows the heard kana and highlights exact mistakes in the character-by-character diff (green = missing, red strikethrough = wrong/extra) alongside the expected Japanese word and TTS playback.
- Speaking a word whose ASR transcript contains kanji without a pure-kana alternative (e.g. `明日` for `先生` / `せんせい`) renders both kanji and resolved kana in the `Heard:` line (`Heard: "明日 (あした)"`) and computes the character-by-character diff in kana rather than raw kanji.
- Tapping `Can't speak now (type instead)` stops any active speech recognition, switches the current card to the Stage 2 hiragana/katakana typing input without penalizing stage or streak, and resets back to speech input on the next card.
