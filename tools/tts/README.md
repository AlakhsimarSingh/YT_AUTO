# Chatterbox voices (local, GPU)

Expressive TTS for the episodes. Set up once with `npm run setup`, which:

- creates `tools/tts/.venv` with Python 3.14 from `requirements.lock.txt` (exact versions, torch built for CUDA 12.8)
- downloads the pinned model commits listed in `models.py` (Chatterbox and Whisper small.en, ~4 GB)

Then `npm run voices` uses it automatically. See `docs/REPRODUCING.md`.

- `refs/`: one reference clip per character, recorded with their Kokoro voice. Chatterbox copies the timbre and does its own acting. They're kept and fingerprinted; delete one only to recast that voice.
- `chatterbox_job.py` renders lines (seeded per line); `transcribe.py` checks each take with Whisper and times the words for captions.
- Delivery is set per line in the episode script: `emotion`, plus an optional `intensity` (about -0.3 to 0.6). Use `take: 1, 2, ...` for a different take of the same line.
- Per-character defaults (how much each person emotes) are in `src/audio/voices.ts`.
- Outputs carry Chatterbox's inaudible watermark, which fits with disclosing the voices as AI-generated.
