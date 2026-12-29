"""Download the language data once, at build time.

    python scripts/fetch_models.py nltk      NLTK packages
    python scripts/fetch_models.py vectors   GloVe -> assets/vectors/

GloVe is stored as two sorted, memory-mappable arrays. A lookup is then a
binary search on disk pages, so the 400k-word model never has to be parsed
into process memory (word2vec-google-news-300 needs ~4 GB for the same job).
"""
import gzip
import hashlib
import sys
import urllib.request
from pathlib import Path

VECTOR_DIR = Path(__file__).resolve().parent.parent / "assets" / "vectors"
GLOVE_URL = (
    "https://github.com/RaRe-Technologies/gensim-data/releases/download/"
    "glove-wiki-gigaword-50/glove-wiki-gigaword-50.gz"
)
GLOVE_SHA256 = "5c55f98957aa9fed8d2ac5fb1dcff57af3b23c5a3ee7af3f7945f8d49198eb24"
MAX_WORD_BYTES = 32

NLTK_PACKAGES = (
    "punkt",
    "punkt_tab",
    "averaged_perceptron_tagger",
    "averaged_perceptron_tagger_eng",
    "wordnet",
    "stopwords",
)


def fetch_nltk():
    import nltk

    for package in NLTK_PACKAGES:
        if not nltk.download(package, quiet=True):
            raise SystemExit(f"NLTK package could not be downloaded: {package}")


def fetch_vectors():
    import numpy as np

    VECTOR_DIR.mkdir(parents=True, exist_ok=True)
    archive = VECTOR_DIR / "glove.gz"
    urllib.request.urlretrieve(GLOVE_URL, archive)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    if digest != GLOVE_SHA256:
        archive.unlink()
        raise SystemExit(f"GloVe checksum mismatch: {digest}")

    words, rows = [], []
    with gzip.open(archive, "rt", encoding="utf-8") as lines:
        next(lines)  # "400000 50" header
        for line in lines:
            word, values = line.rstrip().split(" ", 1)
            encoded = word.encode("utf-8")
            if len(encoded) <= MAX_WORD_BYTES:
                words.append(encoded)
                rows.append(np.array(values.split(" "), dtype=np.float32))

    vocab = np.array(words, dtype=f"S{MAX_WORD_BYTES}")
    matrix = np.stack(rows)
    matrix /= np.linalg.norm(matrix, axis=1, keepdims=True)
    order = np.argsort(vocab)
    np.save(VECTOR_DIR / "vocab.npy", vocab[order])
    np.save(VECTOR_DIR / "vectors.npy", matrix[order].astype(np.float16))
    archive.unlink()


if __name__ == "__main__":
    targets = sys.argv[1:] or ["nltk", "vectors"]
    if "nltk" in targets:
        fetch_nltk()
    if "vectors" in targets:
        fetch_vectors()
