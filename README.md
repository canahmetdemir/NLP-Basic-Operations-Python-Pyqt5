# NLP Basic Operations

Fifteen classic natural language processing operations on your own English text, shown next to the Python that runs them. The web interface is bilingual (Turkish and English), and the original PyQt5 desktop window is still included.

![Part-of-speech tags shown under each word, with the source method beside them](docs/screenshot.png)

## Quick start

```bash
docker compose up -d --build
```

Open <http://localhost:8087>. The first build downloads the language data; after that the container needs no network access.

- Use another port: `PORT=9087 docker compose up -d`
- Stop it: `docker compose down`

## Operations

| Group | Operation | Built on |
| :--- | :--- | :--- |
| Words | Tokenization | NLTK Punkt |
| | Part-of-speech tagging | NLTK averaged perceptron, Penn Treebank tags |
| | Stopword filtering | NLTK stopwords |
| Roots | Porter stemmer | NLTK |
| | Snowball stemmer | NLTK |
| | Lemmatization | WordNet |
| | Morpheme analysis (root and suffix) | WordNet lemmas |
| Meaning | WordNet similarity | Wu-Palmer score over all sense pairs |
| | Word vector similarity | GloVe, cosine similarity |
| | Related words in the text | GloVe, all word pairs above a threshold |
| Frequency | Lexical density and frequency | NLTK `FreqDist` |
| | Following words | Bigram counts |
| | Trigram frequency | Trigram counts |
| Structure | Phrase chunking | Five tag patterns, such as adjective + noun |
| | Document structure | Line rules, with spaCy counting sentences |

The models are trained on English, so other languages will not give useful results.

## Source code inspector

The panel beside each result shows the method behind it, read from `src/nlp_core/model.py` with its original line numbers. Switch to **Full file** to see the method highlighted in context.

## Memory use

The first version loaded `word2vec-google-news-300`, which needs about 4 GB of RAM. This one uses `glove-wiki-gigaword-50`, converted at build time into two sorted, memory-mapped arrays. Looking up a word is a binary search on disk, so the 400,000-word vocabulary is never loaded into process memory.

Measured on arm64: about 57 MB when idle, and 270–290 MB once every model has been used. `docker-compose.yml` caps the container at 512 MB.

## Desktop version

Use Python 3.12.

```bash
pip install -r requirements-desktop.txt
python scripts/fetch_models.py
python -m src.desktop_gui.main_screen
```

<img src="https://github.com/canahmetdemir/NLP-Basic-Operations-Python-Pyqt5/assets/100479281/2dd316f5-4af4-4080-b965-f98dc56c96c2" width="700" alt="The original PyQt5 window">

## Project structure

```text
├── Dockerfile, docker-compose.yml    Single container on port 8087
├── assets/pos_tags.json              Penn Treebank tags in English and Turkish
├── scripts/fetch_models.py           Downloads NLTK data, builds the GloVe arrays
├── src/
│   ├── nlp_core/
│   │   ├── model.py                  The fifteen operations
│   │   ├── vectors.py                Memory-mapped word vectors
│   │   └── operations.py             Connects the desktop window to the model
│   └── desktop_gui/                  Original PyQt5 window
└── webapp/
    ├── app.py                        FastAPI routes and source extraction
    └── static/                       Interface, with no build step
```

## Data and fonts

[NLTK](https://www.nltk.org/), [spaCy](https://spacy.io/), [WordNet](https://wordnet.princeton.edu/) and [GloVe](https://nlp.stanford.edu/projects/glove/) (PDDL). The Gentium Book Plus, Fira Sans and Fira Mono fonts are served locally under the SIL Open Font License.
