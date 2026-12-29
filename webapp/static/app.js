"use strict";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

function initialLang() {
  const wanted = [query.get("lang"), stored("lang"), ...(navigator.languages || [])];
  for (const value of wanted) {
    const code = (value || "").slice(0, 2).toLowerCase();
    if (code in STRINGS) return code;
  }
  return "en";
}

const state = {
  lang: initialLang(),
  op: query.get("op"),
  scope: query.get("code") === "file" ? "file" : "function",
  threshold: 0.75,
  contentOnly: false,
  onlyChanged: false,
  family: null,
  operations: {}, tags: {}, source: null, maxText: 20000,
  response: null,   // last { result, ms }
  message: "empty_text",
};

/* ------------------------------------------------------------- helpers */

function t(key, vars = {}) {
  const text = STRINGS[state.lang][key];
  return text.replace(/\{(\w+)\}/g, (_, name) =>
    typeof vars[name] === "number" ? num(vars[name]) : vars[name]);
}
function plural(key, n) {
  return STRINGS[state.lang][key][n === 1 ? 0 : 1].replace("{n}", num(n));
}
const num = (value) => new Intl.NumberFormat(state.lang).format(value);
const dec = (value, digits = 2) => new Intl.NumberFormat(state.lang,
  { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

/* el("td.n", {title}, child, …): all user text goes in as text nodes, never as HTML */
function el(spec, attrs, ...children) {
  const [tag, ...classes] = spec.split(".");
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(" ");
  fill(node, attrs, children);
  return node;
}
function svg(tag, attrs, ...children) {
  return fill(document.createElementNS("http://www.w3.org/2000/svg", tag), attrs, children);
}
function fill(node, attrs, children) {
  for (const [name, value] of Object.entries(attrs || {})) {
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined));
  return node;
}

function table(headers, rows, className) {
  return el("div.scroll-x", { },
    el(className ? `table.${className}` : "table", null,
      el("thead", null, el("tr", null, headers.map(([label, cls]) =>
        el(cls ? `th.${cls}` : "th", { scope: "col" }, label)))),
      el("tbody", null, rows)));
}
const word = (text) => el("td.w", { lang: "en", translate: "no" }, text);
const number = (text) => el("td.n", null, text);
const barCell = (share) => el("td.bar-cell", { "aria-hidden": "true" },
  el("span.bar-fill", { style: `width:${(share * 100).toFixed(1)}%` }));

function cappedNote(result) {
  return result.total > result.rows.length
    ? el("p.note", null, t("capped", { shown: result.rows.length, total: result.total })) : null;
}

/* The gloss: one word per column, its analysis on the line below. */
function gloss(items, className = "") {
  return el(`div.gloss${className}`, { lang: "en", translate: "no" }, items.map(([top, under, cls]) =>
    el(cls ? `span.${cls}` : "span", null, el("b", null, top), el("small", null, under))));
}

/* ------------------------------------------------------------- views */

const PUNCT = /^[^\p{L}\p{N}]+$/u;

function family(tag) {
  if (/^NN/.test(tag)) return "noun";
  if (/^VB|^MD/.test(tag)) return "verb";
  if (/^JJ/.test(tag)) return "adj";
  if (/^RB/.test(tag)) return "adv";
  if (tag === "CD") return "num";
  return "func";
}

function formsView(result) {
  // Stemmers also lowercase; that alone is not a change worth marking.
  const differs = ([a, b]) => a.toLowerCase() !== b.toLowerCase();
  const changed = result.tokens.filter(differs);
  const shown = state.onlyChanged ? changed : result.tokens;
  return {
    status: t("s_changed", { k: changed.length, n: result.tokens.length }),
    empty: !shown.length,
    body: [gloss(shown.map((pair) => (differs(pair) ? [...pair, "changed"] : [pair[0], "", ""])))],
  };
}

const VIEWS = {
  tokenize: (r) => ({
    status: t("s_tokens", { n: r.tokens.length, types: r.types }),
    body: [gloss(r.tokens.map((token, i) => [token, num(i + 1), PUNCT.test(token) ? "punct" : ""]), ".boundaries")],
  }),

  pos(r) {
    const counts = {}, tagCounts = {};
    for (const [, tag] of r.tokens) {
      counts[family(tag)] = (counts[family(tag)] || 0) + 1;
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
    if (!counts[state.family]) state.family = null;
    const names = STRINGS[state.lang].families;
    const legend = el("div.legend", null, Object.keys(names).filter((key) => counts[key]).map((key) =>
      el(`button.${key}`, {
        type: "button", "data-family": key, "aria-pressed": String(state.family === key),
        onclick: () => {
          state.family = state.family === key ? null : key;
          renderResult();
          document.querySelector(`[data-family="${key}"]`).focus();
        },
      }, `${names[key]} ${num(counts[key])}`)));
    const rows = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).map(([tag, n]) => {
      const info = state.tags[tag];
      const meaning = info ? info[state.lang === "tr" ? "description_tr" : "description"] : "";
      return el("tr", null, el("td", { translate: "no" }, tag), el("td", null, meaning), number(num(n)));
    });
    return {
      status: t("s_tagged", { n: r.tokens.length }),
      body: [
        legend,
        gloss(r.tokens.map(([w, tag]) => [w, tag, family(tag) + (state.family === family(tag) ? ".hit" : "")]),
          state.family ? ".pos.filtered" : ".pos"),
        el("h3.subhead", null, t("tag_table")),
        table([[t("h_tag")], [t("h_meaning")], [t("h_count"), "n"]], rows),
      ],
    };
  },

  stopwords: (r) => ({
    status: t("s_stop", { k: r.tokens.filter(([, stop]) => stop).length, n: r.tokens.length }),
    empty: !r.tokens.length,
    body: [
      el("p.running", { lang: "en" }, r.tokens.flatMap(([w, stop]) => [stop ? el("del", null, w) : w, " "])),
      el("h3.subhead", null, t("cleaned")),
      el("p.running", { lang: "en" }, r.cleaned || "–"),
    ],
  }),

  porter: formsView,
  snowball: formsView,
  lemma: formsView,

  morpheme: (r) => ({
    status: t("s_morph", { n: r.total }),
    empty: !r.total,
    body: [
      table([[t("h_word")], [t("h_root")], [t("h_suffix")]], r.rows.map(([w, root, suffix]) =>
        el("tr", null, word(w), word(root),
          suffix ? el("td.w", { lang: "en", translate: "no" }, el("em", null, `-${suffix}`))
            : el("td", null, t("irregular"))))),
      cappedNote(r),
    ],
  }),

  wordnet(r) {
    if (r.missing.length) return { note: t("missing", { w: r.missing.join(", ") }) };
    if (!r.total) return { note: t("no_relation") };
    const sense = (name, definition) =>
      el("td.w", { lang: "en", translate: "no" }, name, el("small", null, definition));
    return {
      status: t("s_wordnet", { n: r.total }),
      body: [
        table([[t("h_sense1", { w: $("word1").value.trim() })], [t("h_sense2", { w: $("word2").value.trim() })], [t("h_similarity"), "n"]],
          r.rows.map(([n1, d1, n2, d2, score]) =>
            el("tr", null, sense(n1, d1), sense(n2, d2), number(dec(score))))),
        cappedNote(r),
      ],
    };
  },

  vector_pair(r) {
    if (r.missing.length) return { note: t("missing", { w: r.missing.join(", ") }) };
    const at = (value) => `left:${Math.max(0, Math.min(1, value)) * 100}%`;
    const marks = r.reference.map(([a, b, value], i) =>
      el(`div.mark${i % 2 ? ".up" : ""}`, { style: at(value) },
        el("span", { lang: "en", translate: "no" }, `${a}, ${b}`), el("br"), dec(value)));
    return {
      status: t("s_vector"),
      body: [
        el("p.measure", null, dec(r.similarity)),
        el("div.scale", null, el("div.line"), marks, el("div.you", { style: at(r.similarity) })),
        el("div.scale-ends", null, el("span", null, t("scale_low")), el("span", null, t("scale_high"))),
      ],
    };
  },

  text_relations(r) {
    const drawn = r.rows.slice(0, 24);
    return {
      status: t("s_relations", { n: r.total }),
      empty: !r.total,
      body: [
        el("div.scroll-x", null, arcs(drawn)),
        el("p.note", { style: "margin:0 0 20px" }, t("arcs_note", { n: drawn.length })),
        table([[t("h_word1")], [t("h_word2")], [t("h_similarity"), "n"]], r.rows.map(([a, b, value]) =>
          el("tr", null, word(a), word(b), number(dec(value))))),
        cappedNote(r),
      ],
    };
  },

  density(r) {
    const top = r.rows.length ? r.rows[0][1] : 1;
    return {
      status: t("s_density", { u: r.unique, w: r.words, d: dec(r.density) }),
      empty: !r.total,
      body: [
        table([[t("h_word")], [t("h_count"), "n"], [""]], r.rows.map(([w, n]) =>
          el("tr", null, word(w), number(num(n)), barCell(n / top)))),
        cappedNote(r),
      ],
    };
  },

  distribution: (r) => ({
    status: t("s_following", { n: r.total }),
    empty: !r.total,
    body: [
      table([[t("h_word")], [t("h_follow")]], r.rows.map(([w, , next]) =>
        el("tr", null, word(w), el("td.w", { lang: "en", translate: "no" }, next.map(([follower, n]) =>
          el("span.follow", null, follower, n > 1 ? el("sub", null, num(n)) : null)))))),
      cappedNote(r),
    ],
  }),

  trigram(r) {
    const top = r.rows.length ? r.rows[0][1] : 1;
    return {
      status: t("s_trigram", { n: r.total }),
      empty: !r.total,
      body: [
        top === 1 ? el("p.note", { style: "margin:0 0 16px" }, t("trigram_once")) : null,
        table(top === 1 ? [[t("h_trigram")], [t("h_count"), "n"]] : [[t("h_trigram")], [t("h_count"), "n"], [""]],
          r.rows.map(([gram, n]) =>
            el("tr", null, word(gram), number(num(n)), top === 1 ? null : barCell(n / top)))),
        cappedNote(r),
      ],
    };
  },

  phrases: (r) => ({
    status: t("s_phrases", { n: r.total }),
    empty: !r.total,
    body: [
      table([[t("h_before"), "left"], [t("h_phrase"), "hit"], [t("h_after"), "right"], [t("h_pattern"), "kind"]],
        r.rows.map(([before, phrase, after, kind]) =>
          el("tr", { lang: "en" },
            el("td.left", null, el("bdi", null, before.join(" "))),
            el("td.hit", null, el("mark", null, phrase.join(" "))),
            el("td.right", null, after.join(" ")),
            el("td.kind", { lang: state.lang }, STRINGS[state.lang].kinds[kind]))), "kwic"),
      cappedNote(r),
    ],
  }),

  structure: (r) => ({
    status: t("s_structure", { n: r.total }),
    empty: !r.total && !r.skipped,
    body: [
      el("dl.outline", null, r.rows.flatMap(([kind, line, sentences]) => [
        el("dt", null, STRINGS[state.lang].elements[kind],
          sentences ? el("small", null, plural("sentences", sentences)) : null),
        el(`dd.${kind.toLowerCase().replace(" ", "-")}`, { lang: "en" }, line),
      ])),
      r.skipped ? el("p.note", null, plural("skipped", r.skipped)) : null,
      cappedNote(r),
    ],
  }),
};

/* Words on a line in text order; each arc joins a related pair. */
function arcs(pairs) {
  const present = new Set(pairs.flatMap(([a, b]) => [a, b]));
  const order = [];
  for (const match of $("text").value.toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)) {
    if (present.delete(match[0])) order.push(match[0]);
  }
  order.push(...present);

  const width = Math.max(680, order.length * 27 + 60);
  const step = (width - 60) / Math.max(1, order.length - 1);
  const x = Object.fromEntries(order.map((w, i) => [w, 20 + i * step]));
  const reach = Math.max(...pairs.map(([a, b]) => Math.abs(x[a] - x[b])));
  const lift = Math.min(170, reach / 2 + 10);
  const base = lift + 8;

  const paths = pairs.map(([a, b, value]) => {
    const [from, to] = [Math.min(x[a], x[b]), Math.max(x[a], x[b])];
    const ry = ((to - from) / reach) * lift;
    const path = svg("path", {
      d: `M${from},${base}A${(to - from) / 2},${ry} 0 0 1 ${to},${base}`,
      "stroke-width": (0.8 + (value - 0.3) * 4).toFixed(2),
    }, svg("title", null, `${a}, ${b}: ${dec(value)}`));
    return { path, a, b };
  });

  let chosen = null;
  const labels = order.map((w) => {
    const pick = () => {
      chosen = chosen === w ? null : w;
      const linked = new Set([chosen]);
      for (const { path, a, b } of paths) {
        const on = chosen === a || chosen === b;
        if (on) linked.add(a).add(b);
        path.classList.toggle("on", on);
        path.classList.toggle("dim", chosen !== null && !on);
      }
      labels.forEach((label, i) => {
        label.classList.toggle("dim", chosen !== null && !linked.has(order[i]));
        label.setAttribute("aria-pressed", String(order[i] === chosen));
      });
    };
    return svg("g", {
      tabindex: 0, role: "button", "aria-pressed": "false", "aria-label": w, onclick: pick,
      onkeydown: (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(); }
      },
    }, svg("text", { transform: `translate(${x[w] - 4},${base + 16}) rotate(48)` }, w));
  });
  return svg("svg", {
    class: "arcs", viewBox: `0 0 ${width + 30} ${base + 24 + Math.max(...order.map((w) => w.length)) * 7}`, role: "group", "aria-label": t("arcs_label"),
    lang: "en", translate: "no",
  }, paths.map(({ path }) => path), labels);
}

/* ------------------------------------------------------------- result */

function renderResult() {
  const status = $("status"), output = $("output");
  status.classList.remove("error");
  if (!state.response) {
    const failed = state.message.startsWith("err_");
    status.classList.toggle("error", failed);
    status.textContent = failed ? t(state.message, { code: state.errorCode }) : "";
    output.replaceChildren(...(failed || state.message === "working"
      ? [] : [el("p.empty", null, t(state.message))]));
    return;
  }
  const view = VIEWS[state.op](state.response.result);
  if (view.note) {
    status.textContent = "";
    output.replaceChildren(el("p.empty", null, view.note));
    return;
  }
  status.textContent = `${view.status} (${t("ms", { ms: state.response.ms })})`;
  output.replaceChildren(...(view.empty ? [el("p.empty", null, t("empty_result"))]
    : view.body.filter(Boolean)));
}

function renderControls() {
  const box = $("controls");
  box.replaceChildren();
  const check = (key, prop, after) => el("label", null,
    el("input", {
      type: "checkbox", name: prop, checked: state[prop] ? "" : null,
      onchange: (event) => { state[prop] = event.target.checked; after(); },
    }), t(key));
  if (state.op === "pos") box.append(check("content_only", "contentOnly", run));
  if (["porter", "snowball", "lemma"].includes(state.op)) box.append(check("only_changed", "onlyChanged", renderResult));
  if (state.op === "text_relations") {
    const readout = el("output", null, dec(state.threshold));
    box.append(el("label", null, t("threshold"), el("input", {
      type: "range", name: "threshold", min: "0.3", max: "0.95", step: "0.05", value: state.threshold,
      oninput: (event) => {
        state.threshold = Number(event.target.value);
        readout.textContent = dec(state.threshold);
        runSoon();
      },
    }), readout));
  }
}

let controller = null, timer = null;

function runSoon() {
  clearTimeout(timer);
  timer = setTimeout(run, 350);
}

async function run() {
  clearTimeout(timer);
  controller?.abort();
  const isPair = state.operations[state.op].input === "pair";
  const words = [$("word1").value.trim(), $("word2").value.trim()];
  const text = $("text").value;
  if (isPair ? !(words[0] && words[1]) : !text.trim()) {
    show(null, isPair ? "empty_pair" : "empty_text");
    return;
  }
  const mine = controller = new AbortController();
  const slow = setTimeout(() => { $("status").textContent = t("working"); $("result").classList.add("busy"); }, 250);
  try {
    const response = await fetch(`/api/run/${state.op}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: mine.signal,
      body: JSON.stringify(isPair ? { word1: words[0], word2: words[1] }
        : { text, threshold: state.threshold, content_only: state.contentOnly }),
    });
    if (!response.ok) {
      state.errorCode = String(response.status);
      if (mine === controller) show(null, "err_server");
      return;
    }
    const data = await response.json();
    if (mine === controller) show(data);
  } catch (error) {
    if (error.name !== "AbortError" && mine === controller) show(null, "err_network");
  } finally {
    clearTimeout(slow);
    if (mine === controller) $("result").classList.remove("busy");
  }
}

function show(response, message = "") {
  $("result").classList.remove("busy");
  state.response = response;
  state.message = message;
  renderResult();
}

/* ------------------------------------------------------------- source */

const indentOf = (runs) => (runs.length ? runs.map(([, text]) => text).join("").match(/^ */)[0].length : 0);

function codeLines(first, last, marked) {
  const rows = [];
  // A single method is shown flush left; the full file keeps its own indentation.
  const dedent = marked ? 0 : indentOf(state.source.lines[first - 1]);
  for (let n = first; n <= last; n += 1) {
    let runs = state.source.lines[n - 1];
    const indent = indentOf(runs);
    if (runs.length && dedent) runs = [[runs[0][0], runs[0][1].slice(dedent)], ...runs.slice(1)];
    const on = marked?.some(([a, b]) => n >= a && n <= b);
    rows.push(el(on ? "li.on" : "li", null, el("span", { "aria-hidden": "true" }, String(n)),
      el("code", { style: `--indent:${Math.max(0, indent - dedent) + 4}ch` }, runs.length ? runs.map(([cls, text]) => (cls ? el(`span.t-${cls}`, null, text) : text)) : "\n")));
  }
  return rows;
}

function sourceSpans() {
  return state.operations[state.op].symbols.map((name) => state.source.spans[name]);
}

function renderSource() {
  if (!state.source) return;
  const spans = sourceSpans(), { file, lines } = state.source;
  const whole = state.scope === "file";
  const scroller = $("code-scroll");
  scroller.replaceChildren(el("ol", null, whole ? codeLines(1, lines.length, spans)
    : spans.flatMap(([a, b], i) => [i ? el("li.gap", { "aria-hidden": "true" }) : null, ...codeLines(a, b)])));
  $("code-where").textContent = whole ? t("code_file", { file, n: lines.length })
    : t("code_where", { file, a: String(spans[0][0]), b: String(spans[0][1]) });
  const target = whole && scroller.querySelector(".on");
  scroller.scrollTop = target ? target.offsetTop - scroller.offsetTop - 60 : 0;
  scroller.scrollLeft = 0;
  document.querySelectorAll("[data-scope]").forEach((button) =>
    button.setAttribute("aria-pressed", String(button.dataset.scope === state.scope)));
}

async function copySource() {
  const plain = state.source.lines.map((runs) => runs.map(([, text]) => text).join(""));
  const text = state.scope === "file" ? plain.join("\n")
    : sourceSpans().map(([a, b]) => plain.slice(a - 1, b).join("\n")).join("\n\n");
  let key = "copied";
  try { await navigator.clipboard.writeText(text); } catch { key = "copy_failed"; }
  $("copy").textContent = t(key);
  setTimeout(() => { $("copy").textContent = t("copy"); }, 1500);
}

/* ------------------------------------------------------------- page */

function urlFor(op) {
  const params = new URLSearchParams({ op, lang: state.lang });
  if (state.scope === "file") params.set("code", "file");
  return `?${params}`;
}

function updateSampleState() {
  document.querySelectorAll("[data-sample]").forEach((button) => button.setAttribute("aria-pressed",
    String(SAMPLES[button.dataset.sample] === $("text").value)));
  $("count").textContent = t("count", { n: $("text").value.length, max: state.maxText });
}

function renderPage() {
  const strings = STRINGS[state.lang];
  const [title, about] = strings.ops[state.op];
  const isPair = state.operations[state.op].input === "pair";
  document.documentElement.lang = state.lang;
  document.title = `${title} | NLP Basic Operations`;
  document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = t(node.dataset.i18n); });
  document.querySelectorAll("[data-i18n-label]").forEach((node) => node.setAttribute("aria-label", t(node.dataset.i18nLabel)));
  document.querySelectorAll("[data-lang]").forEach((node) => node.setAttribute("aria-pressed", String(node.dataset.lang === state.lang)));
  $("copy").textContent = t("copy");

  const groups = Object.entries(strings.groups).map(([group, label]) => [label,
    Object.keys(state.operations).filter((op) => state.operations[op].group === group)]);
  $("op-list").replaceChildren(...groups.flatMap(([label, ops]) => [
    el("h2", null, label),
    el("ul", null, ops.map((op) => el("li", null, el("a", {
      href: urlFor(op), "data-op": op, "aria-current": op === state.op ? "page" : null,
    }, strings.ops[op][0])))),
  ]));
  $("op-select").replaceChildren(...groups.map(([label, ops]) =>
    el("optgroup", { label }, ops.map((op) => el("option", { value: op }, strings.ops[op][0])))));
  $("op-select").value = state.op;

  $("samples").replaceChildren(...Object.keys(SAMPLES).map((key) => el("button", {
    type: "button", "data-sample": key, onclick: () => { $("text").value = SAMPLES[key]; textChanged(); run(); },
  }, strings.samples[key])));
  $("samples").hidden = isPair;
  $("text-input").hidden = isPair;
  $("pair-input").hidden = !isPair;
  $("input-title").textContent = t(isPair ? "pair_title" : "text_title");
  $("op-title").textContent = title;
  $("op-about").textContent = about;
  updateSampleState();
  renderControls();
  renderSource();
}

function openOperation(op, push = true) {
  if (!(op in state.operations)) op = "pos";
  const keepFocus = document.activeElement?.dataset?.op;
  state.op = op;
  state.response = null;
  state.message = "working";
  if (push) history.pushState(null, "", urlFor(op));
  renderPage();
  renderResult();
  if (keepFocus) document.querySelector(`[data-op="${op}"]`).focus({ preventScroll: true });
  run();
}

function textChanged() {
  store("text", $("text").value);
  updateSampleState();
}

$("op-list").addEventListener("click", (event) => {
  const link = event.target.closest("[data-op]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault();
  openOperation(link.dataset.op);
});
$("op-select").addEventListener("change", (event) => openOperation(event.target.value));
$("text").addEventListener("input", () => { textChanged(); runSoon(); });
$("pair-input").addEventListener("input", runSoon);
$("pair-input").addEventListener("submit", (event) => { event.preventDefault(); run(); });
$("copy").addEventListener("click", copySource);
document.querySelectorAll("[data-lang]").forEach((button) => button.addEventListener("click", () => {
  state.lang = button.dataset.lang;
  store("lang", state.lang);
  history.replaceState(null, "", urlFor(state.op));
  renderPage();
  renderResult();
}));
document.querySelectorAll("[data-scope]").forEach((button) => button.addEventListener("click", () => {
  state.scope = button.dataset.scope;
  history.replaceState(null, "", urlFor(state.op));
  renderSource();
}));
addEventListener("popstate", () => {
  const params = new URLSearchParams(location.search);
  if (params.get("lang") in STRINGS) state.lang = params.get("lang");
  openOperation(params.get("op"), false);
});

async function start() {
  const get = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path);
    return response.json();
  };
  try {
    const [catalogue, tags, source] = await Promise.all(
      ["/api/operations", "/api/tags", "/api/source"].map(get));
    state.operations = catalogue.operations;
    state.maxText = catalogue.max_text;
    state.tags = Object.fromEntries(tags.map((row) => [row.tag, row]));
    state.source = source;
  } catch {
    $("status").classList.add("error");
    $("status").textContent = t("err_network");
    return;
  }
  $("text").maxLength = state.maxText;
  $("text").value = stored("text") || SAMPLES.article;
  $("word1").value = "ship";
  $("word2").value = "boat";
  openOperation(state.op, false);
}
start();
