"""Renders a batch of dialogue lines with Chatterbox (local, GPU).

Called by scripts/voices.ts with a JSON job file:
  [{ "segments": [{"text": ..., "pause_after": 0.38}, ...], "ref": "path/to/reference.wav", "exaggeration": 0.6,
     "cfg_weight": 0.4, "temperature": 0.8, "seed": 123, "out": "path/to/out.wav" }, ...]
Segments are recorded separately and joined with real silence, so a pause
lands exactly where the script puts it. The model loads once per batch. Each line is seeded, so re-running gives the
same take; change the seed (or the line) to get a different take.
"""

import json
import os
import sys

import numpy as np
import soundfile as sf
import torch
from chatterbox.tts import ChatterboxTTS
from models import chatterbox_dir


def trim(wav: "np.ndarray", threshold: float = 0.01) -> "np.ndarray":
    """Cut leading/trailing silence so the scripted pause is the only gap."""
    loud = np.nonzero(np.abs(wav) > threshold)[0]
    if len(loud) == 0:
        return wav
    pad = 600  # 25 ms at 24 kHz
    return wav[max(0, loud[0] - pad) : loud[-1] + pad]


def main(job_path: str) -> None:
    with open(job_path, encoding="utf-8-sig") as f:
        job = json.load(f)
    # WILLOWMERE_DEVICE=cpu forces the CPU (benchmarking a GPU-less server on a GPU machine).
    device = os.environ.get("WILLOWMERE_DEVICE") or ("cuda" if torch.cuda.is_available() else "cpu")
    print(f"chatterbox: {len(job)} line(s) on {device}", flush=True)
    model = ChatterboxTTS.from_local(chatterbox_dir(), device)  # pinned weights (models.py)
    for item in job:
        torch.manual_seed(item["seed"])
        if device == "cuda":
            torch.cuda.manual_seed_all(item["seed"])
        pieces = []
        for seg in item["segments"]:
            wav = model.generate(
                seg["text"],
                audio_prompt_path=item["ref"],
                exaggeration=item["exaggeration"],
                cfg_weight=item["cfg_weight"],
                temperature=item["temperature"],
            ).squeeze(0).cpu().numpy()
            pieces.append(trim(wav))
            if seg["pause_after"] > 0:
                pieces.append(np.zeros(int(seg["pause_after"] * model.sr), dtype=np.float32))
        sf.write(item["out"], np.concatenate(pieces), model.sr)
        print("  done: " + " / ".join(s["text"] for s in item["segments"]), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
