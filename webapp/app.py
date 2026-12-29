"""Single-container web front for the NLP core (src/nlp_core)."""
import ast
import io
import keyword
import threading
import time
import tokenize
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from src.nlp_core.model import POS_TAGS_PATH, get_model
from src.nlp_core.vectors import get_vectors

ROOT_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = Path(__file__).resolve().parent / "static"
MODEL_FILE = "src/nlp_core/model.py"

MAX_TEXT = 20_000
MAX_ROWS = 300
REFERENCE_PAIRS = [("coffee", "tea"), ("doctor", "hospital"), ("river", "keyboard")]

# NLTK's lazy corpus loaders are not thread-safe, so analyses run one at a time.
RUN_LOCK = threading.Lock()

app = FastAPI(title="NLP Basic Operations", version="2.0.0")


class RunRequest(BaseModel):
    text: str = Field("", max_length=MAX_TEXT)
    word1: str = Field("", max_length=64)
    word2: str = Field("", max_length=64)
    threshold: float = Field(0.5, ge=0.0, le=1.0)
    content_only: bool = False


def _capped(rows: List[Any]) -> Dict[str, Any]:
    return {"rows": rows[:MAX_ROWS], "total": len(rows)}


def run_tokenize(req: RunRequest) -> Dict[str, Any]:
    tokens = get_model().tokenize(req.text)
    return {"tokens": tokens, "types": len({token.lower() for token in tokens})}


def run_pos(req: RunRequest) -> Dict[str, Any]:
    tagged = get_model().part_of_speech_tagging(req.text, content_only=req.content_only)
    return {"tokens": [[word, tag] for word, tag, _ in tagged]}


def _aligned(req: RunRequest, forms: List[str]) -> Dict[str, Any]:
    return {"tokens": [list(pair) for pair in zip(get_model().tokenize(req.text), forms)]}


def run_porter(req: RunRequest) -> Dict[str, Any]:
    return _aligned(req, get_model().apply_porter_stemmer(req.text))


def run_snowball(req: RunRequest) -> Dict[str, Any]:
    return _aligned(req, get_model().apply_snowball_stemmer(req.text))


def run_lemma(req: RunRequest) -> Dict[str, Any]:
    return _aligned(req, get_model().lemmatization(req.text))


def run_stopwords(req: RunRequest) -> Dict[str, Any]:
    model = get_model()
    return {
        "tokens": [[word, is_stop] for word, is_stop in model.mark_stopwords(req.text)],
        "cleaned": model.stopWords(req.text),
    }


def run_morpheme(req: RunRequest) -> Dict[str, Any]:
    return _capped([list(row) for row in get_model().morpheme_analysis(req.text)])


def run_wordnet(req: RunRequest) -> Dict[str, Any]:
    from nltk.corpus import wordnet as wn

    words = [req.word1.strip().replace(" ", "_"), req.word2.strip().replace(" ", "_")]
    missing = [word for word in words if not wn.synsets(word)]
    rows = [] if missing else get_model().find_relationships(*words)
    return {**_capped(rows), "missing": missing}


def run_vector_pair(req: RunRequest) -> Dict[str, Any]:
    model, words = get_model(), [req.word1.strip(), req.word2.strip()]
    return {
        "similarity": model.find_similarity_using_model(*words),
        "missing": [word for word in words if word not in get_vectors()],
        "reference": [[a, b, model.find_similarity_using_model(a, b)] for a, b in REFERENCE_PAIRS],
    }


def run_text_relations(req: RunRequest) -> Dict[str, Any]:
    return _capped([list(row) for row in get_model().find_word_relationships(req.text, req.threshold)])


def run_density(req: RunRequest) -> Dict[str, Any]:
    unique, density, frequencies = get_model().word_density(req.text)
    # The core walks a set; a stable order keeps equal counts from shuffling between runs.
    frequencies = sorted(frequencies, key=lambda row: (-row[1], row[0]))
    return {**_capped(frequencies), "unique": unique, "density": density,
            "words": sum(count for _, count in frequencies)}


def run_phrases(req: RunRequest) -> Dict[str, Any]:
    model = get_model()
    tokens = model.tokenize(req.text)
    return _capped([
        [tokens[max(0, start - 7):start], tokens[start:end], tokens[end:end + 7], kind]
        for start, end, kind in model.phrase_spans(tokens)
    ])


def run_structure(req: RunRequest) -> Dict[str, Any]:
    model = get_model()
    elements = model.identify_structural_elements(req.text)
    lines = sum(1 for line in req.text.split("\n") if line.strip())
    return {
        "rows": [
            [kind, line, model.count_sentences(line) if kind == "Paragraph" else None]
            for kind, line in elements[:MAX_ROWS]
        ],
        "total": len(elements),
        "skipped": lines - len(elements),
    }


def run_distribution(req: RunRequest) -> Dict[str, Any]:
    following = get_model().word_distribution(req.text)
    rows = [[word, dist.N(), dist.most_common(5)] for word, dist in following.items()]
    return _capped(sorted(rows, key=lambda row: -row[1]))


def run_trigram(req: RunRequest) -> Dict[str, Any]:
    return _capped([[" ".join(gram), count] for gram, count in get_model().trigram_analysis(req.text)])


class Operation(BaseModel):
    group: str
    input: str
    symbols: List[str]  # Model methods shown in the source inspector, main one first
    run: Callable[[RunRequest], Dict[str, Any]] = Field(exclude=True)


def _op(group: str, run: Callable, *symbols: str, input: str = "text") -> Operation:
    return Operation(group=group, input=input, symbols=list(symbols), run=run)


OPERATIONS: Dict[str, Operation] = {
    "tokenize": _op("words", run_tokenize, "tokenize"),
    "pos": _op("words", run_pos, "part_of_speech_tagging"),
    "stopwords": _op("words", run_stopwords, "stopWords", "mark_stopwords"),
    "porter": _op("roots", run_porter, "apply_porter_stemmer"),
    "snowball": _op("roots", run_snowball, "apply_snowball_stemmer"),
    "lemma": _op("roots", run_lemma, "lemmatization", "get_pos_tag"),
    "morpheme": _op("roots", run_morpheme, "morpheme_analysis", "inflection_suffix"),
    "wordnet": _op("meaning", run_wordnet, "find_relationships", input="pair"),
    "vector_pair": _op("meaning", run_vector_pair, "find_similarity_using_model", input="pair"),
    "text_relations": _op("meaning", run_text_relations, "find_word_relationships"),
    "density": _op("frequency", run_density, "word_density"),
    "distribution": _op("frequency", run_distribution, "word_distribution"),
    "trigram": _op("frequency", run_trigram, "trigram_analysis"),
    "phrases": _op("structure", run_phrases, "identify_phrases", "phrase_spans"),
    "structure": _op("structure", run_structure, "identify_structural_elements", "count_sentences"),
}


# ------------------------------------------------------------------ source code

SOFT_NAMES = {"self", "cls"}


def _token_class(token: tokenize.TokenInfo, previous: str) -> Optional[str]:
    if token.type == tokenize.COMMENT:
        return "comment"
    if token.type == tokenize.NUMBER:
        return "number"
    if token.type == tokenize.STRING or tokenize.tok_name[token.type].startswith("FSTRING"):
        return "string"
    if token.type == tokenize.NAME:
        if token.string in {"True", "False", "None"}:
            return "number"
        if keyword.iskeyword(token.string):
            return "keyword"
        if previous in {"def", "class"}:
            return "def"
        if token.string in SOFT_NAMES:
            return "self"
    return None


@lru_cache(maxsize=1)
def _highlighted_model() -> Dict[str, Any]:
    """Every line of model.py as [class, text] runs, plus the span of each method."""
    source = (ROOT_DIR / MODEL_FILE).read_text(encoding="utf-8")
    raw_lines = source.splitlines()
    marks: List[List[tuple]] = [[] for _ in raw_lines]
    previous = ""
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        css = _token_class(token, previous)
        if token.string.strip():
            previous = token.string
        if not css:
            continue
        (first, start), (last, end) = token.start, token.end
        for row in range(first, last + 1):
            left = start if row == first else 0
            right = end if row == last else len(raw_lines[row - 1])
            marks[row - 1].append((left, right, css))

    lines = []
    for text, line_marks in zip(raw_lines, marks):
        runs, cursor = [], 0
        for left, right, css in line_marks:
            if left > cursor:
                runs.append(["", text[cursor:left]])
            runs.append([css, text[left:right]])
            cursor = right
        if cursor < len(text):
            runs.append(["", text[cursor:]])
        lines.append(runs)

    spans = {}
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.FunctionDef):
            first = min([node.lineno, *(d.lineno for d in node.decorator_list)])
            spans[node.name] = [first, node.end_lineno]
    return {"file": MODEL_FILE, "lines": lines, "spans": spans}


# ----------------------------------------------------------------------- routes

@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.get("/api/operations")
def operations() -> Dict[str, Any]:
    return {"operations": OPERATIONS, "max_text": MAX_TEXT}


@app.get("/api/tags")
def tags() -> FileResponse:
    return FileResponse(POS_TAGS_PATH, media_type="application/json")


@app.get("/api/source")
def source() -> Dict[str, Any]:
    return _highlighted_model()


@app.post("/api/run/{op_id}")
def run(op_id: str, req: RunRequest) -> JSONResponse:
    operation = OPERATIONS.get(op_id)
    if operation is None:
        raise HTTPException(404, "Unknown operation")
    if operation.input == "pair" and not (req.word1.strip() and req.word2.strip()):
        raise HTTPException(422, "Two words are required")
    with RUN_LOCK:
        started = time.perf_counter()
        result = operation.run(req)
        elapsed = (time.perf_counter() - started) * 1000
    return JSONResponse({"result": result, "ms": round(elapsed, 1)})


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
