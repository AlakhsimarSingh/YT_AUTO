"""Transcribes generated lines with Whisper, with word timings.

Used to catch bad takes (skipped, slurred or invented words) without anyone
having to listen, and to time the word-by-word captions.

  python transcribe.py job.json
job.json is a list of wav paths. Prints one JSON object per line:
  {"path": ..., "text": ..., "words": [{"w": "Someone", "s": 0.12, "e": 0.48}, ...]}
"""

import json
import os
import sys

import soundfile as sf
import torch
from transformers import pipeline

from models import whisper_dir


def main(job_path: str) -> None:
    with open(job_path, encoding="utf-8-sig") as f:
        paths = json.load(f)
    device = -1 if os.environ.get("WILLOWMERE_DEVICE") == "cpu" else (0 if torch.cuda.is_available() else -1)
    asr = pipeline("automatic-speech-recognition", model=str(whisper_dir()), device=device)  # pinned (models.py)
    for path in paths:
        audio, sr = sf.read(path, dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        out = asr({"raw": audio, "sampling_rate": sr}, return_timestamps="word")
        words = []
        for chunk in out.get("chunks", []):
            start, end = chunk["timestamp"]
            words.append({"w": chunk["text"].strip(), "s": round(start or 0, 3), "e": round(end if end is not None else (start or 0) + 0.3, 3)})
        print(json.dumps({"path": path, "text": out["text"].strip(), "words": words}), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
