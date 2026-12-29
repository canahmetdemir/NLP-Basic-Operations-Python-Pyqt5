"""GloVe kelime vektörleri: diskten eşlenen (mmap), tek örnekli hafif depo."""
from functools import lru_cache
from pathlib import Path

import numpy as np

VECTOR_DIR = Path(__file__).resolve().parents[2] / "assets" / "vectors"


class WordVectors:
    def __init__(self, directory=VECTOR_DIR):
        # mmap_mode="r": dosyalar RAM'e kopyalanmaz, yalnızca dokunulan sayfalar okunur.
        self.vocab = np.load(directory / "vocab.npy", mmap_mode="r")
        self.vectors = np.load(directory / "vectors.npy", mmap_mode="r")

    def index(self, word):
        # Sözlük alfabetik sıralı olduğu için ikili arama yeterlidir.
        key = word.lower().encode("utf-8")
        if not key or len(key) > self.vocab.dtype.itemsize:
            return None
        position = int(np.searchsorted(self.vocab, key))
        if position < len(self.vocab) and self.vocab[position] == key:
            return position
        return None

    def __contains__(self, word):
        return self.index(word) is not None

    def unit_vectors(self, words):
        # Vektörler birim uzunlukta saklanır; iç çarpım doğrudan kosinüs benzerliğidir.
        return np.asarray(self.vectors[[self.index(word) for word in words]], dtype=np.float32)

    def similarity(self, word1, word2):
        first, second = self.unit_vectors([word1, word2])
        return float(first @ second)


@lru_cache(maxsize=1)
def get_vectors():
    # Model süreç boyunca yalnızca bir kez açılır (lazy singleton).
    return WordVectors()
