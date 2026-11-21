"""The exact model versions the voices are made with, pinned to Hugging Face
commits so a fresh machine downloads the same weights (not whatever is newest).

  python models.py      download them all (setup does this)
"""

from pathlib import Path

from huggingface_hub import snapshot_download

CHATTERBOX = ("ResembleAI/chatterbox", "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18")
CHATTERBOX_FILES = ["ve.safetensors", "t3_cfg.safetensors", "s3gen.safetensors", "tokenizer.json", "conds.pt"]
WHISPER = ("openai/whisper-small.en", "e8727524f962ee844a7319d92be39ac1bd25655a")


def chatterbox_dir() -> Path:
    repo, rev = CHATTERBOX
    return Path(snapshot_download(repo, revision=rev, allow_patterns=CHATTERBOX_FILES))


def whisper_dir() -> Path:
    repo, rev = WHISPER
    return Path(snapshot_download(repo, revision=rev))


if __name__ == "__main__":
    print("chatterbox:", chatterbox_dir())
    print("whisper:", whisper_dir())
