"use strict";

const STRINGS = {
  en: {
    skip: "Skip to result",
    tagline: "Fifteen classic language-processing steps on your own English text, next to the Python that runs them.",
    lang_label: "Interface language", nav_label: "Operations", samples_label: "Sample texts",
    text_title: "Text to analyse", pair_title: "Words to compare",
    text_label: "English text", text_hint: "The models are trained on English. Results update as you type.",
    count: "{n} of {max} characters",
    word1: "First word", word2: "Second word",
    code_title: "Source code", scope_function: "Function", scope_file: "Full file",
    copy: "Copy", copied: "Copied", copy_failed: "Copy failed",
    code_where: "{file}, lines {a}–{b}", code_file: "{file}, {n} lines",
    groups: { words: "Words", roots: "Roots", meaning: "Meaning", frequency: "Frequency", structure: "Structure" },
    samples: { article: "Article", outline: "Structured document", story: "Short story" },
    working: "Analysing…",
    err_network: "The server did not answer. Check that the container is running, then edit the text to try again.",
    err_server: "The analysis failed on the server (code {code}). Try a shorter or simpler text.",
    empty_text: "Type or paste some English text above, or pick one of the samples.",
    empty_pair: "Enter two English words above to compare them.",
    empty_result: "Nothing in this text matches.",
    capped: "Showing the first {shown} of {total}.",
    ms: "{ms}\u00a0ms",
    families: { noun: "Nouns", verb: "Verbs", adj: "Adjectives", adv: "Adverbs", num: "Numbers", func: "Function words and punctuation" },
    kinds: { "Noun-Noun Phrase": "Noun + noun", "Adjective-Noun Phrase": "Adjective + noun", "Determiner-Noun Phrase": "Determiner + noun", "Noun-Determiner-Noun Phrase": "Noun + det. + noun", "Adverb-Adjective-Noun Phrase": "Adverb + adj. + noun" },
    elements: { "Title": "Title", "Subheading": "Subheading", "List Item": "List item", "Paragraph": "Paragraph" },
    content_only: "Drop stopwords and punctuation before tagging, as the desktop version does",
    threshold: "Minimum similarity",
    only_changed: "Show only the words that change",
    s_tokens: "{n} tokens, {types} of them distinct",
    s_changed: "{k} of {n} tokens change",
    s_tagged: "{n} tokens tagged",
    s_stop: "{k} of {n} words are stopwords",
    s_morph: "{n} inflected words found",
    s_wordnet: "{n} sense pairs share an ancestor in WordNet",
    s_vector: "Cosine similarity of the two word vectors",
    s_relations: "{n} word pairs are at least this similar",
    s_density: "{u} distinct words out of {w}: a density of {d}",
    s_following: "{n} words are followed by another word",
    s_trigram: "{n} distinct trigrams",
    s_phrases: "{n} phrases found",
    s_structure: "{n} elements recognised",
    cleaned: "Text that remains", tag_table: "Tags in this text",
    h_word: "Word", h_root: "Root", h_suffix: "Suffix", h_tag: "Tag", h_meaning: "Meaning", h_count: "Count",
    h_sense1: "Sense of “{w}”", h_sense2: "Sense of “{w}”", h_similarity: "Similarity", h_follow: "Followed by", h_trigram: "Trigram",
    h_before: "Before", h_phrase: "Phrase", h_after: "After", h_pattern: "Pattern", h_word1: "Word", h_word2: "Related word",
    irregular: "irregular form",
    missing: "Not in the vocabulary: {w}. Check the spelling, or try a more common English word.",
    no_relation: "WordNet has both words, but no path joins their senses.",
    scale_low: "unrelated, 0", scale_high: "identical, 1",
    arcs_label: "Arc diagram of the related words, in text order", arcs_note: "The {n} strongest pairs, in the order the words appear. Select a word to follow its links.",
    trigram_once: "Every trigram occurs once. Repeated phrases only show up in longer or more repetitive texts.",
    sentences: ["1 sentence", "{n} sentences"],
    skipped: ["1 line fits no rule. Lines of five words or fewer count only as a title, subheading or list item.", "{n} lines fit no rule. Lines of five words or fewer count only as a title, subheading or list item."],
    ops: {
      tokenize: ["Tokenization", "Splits the text into words and punctuation marks. Every later step works on these units."],
      pos: ["Part-of-speech tagging", "Gives each token its Penn Treebank tag, so you can see which words act as nouns, verbs or modifiers."],
      stopwords: ["Stopword filtering", "Strikes out very common words such as “the” and “of”, and keeps the ones that carry content."],
      porter: ["Porter stemmer", "Cuts endings off by rule. It is fast and blunt, so the stem is often not a real word."],
      snowball: ["Snowball stemmer", "Porter’s own revision of his algorithm, with cleaner rules for English endings."],
      lemma: ["Lemmatization", "Looks each word up in WordNet and returns its dictionary form, so “went” becomes “go”."],
      morpheme: ["Morpheme analysis", "Separates inflected words into a root and a suffix."],
      wordnet: ["WordNet similarity", "Compares every sense of both words by Wu-Palmer score: how close they sit in the WordNet hierarchy."],
      vector_pair: ["Word vector similarity", "Compares two words by the company they keep in Wikipedia and news text, using GloVe vectors."],
      text_relations: ["Related words in the text", "Finds pairs of words in your text whose GloVe vectors point in a similar direction."],
      density: ["Lexical density and frequency", "Counts how often each content word occurs, and how varied the vocabulary is."],
      distribution: ["Following words", "Lists, for each content word, the words that come right after it once stopwords are removed."],
      trigram: ["Trigram frequency", "Counts every run of three content words."],
      phrases: ["Phrase chunking", "Finds short noun phrases by their tag pattern and lines them up with their context."],
      structure: ["Document structure", "Labels each line as a title, subheading, list item or paragraph."],
    },
  },
  tr: {
    skip: "Sonuca geç",
    tagline: "Kendi İngilizce metniniz üzerinde on beş temel dil işleme adımı, çalıştıran Python koduyla yan yana.",
    lang_label: "Arayüz dili", nav_label: "İşlemler", samples_label: "Örnek metinler",
    text_title: "İncelenecek metin", pair_title: "Karşılaştırılacak sözcükler",
    text_label: "İngilizce metin", text_hint: "Modeller İngilizce için eğitildi. Sonuçlar siz yazdıkça güncellenir.",
    count: "{n} / {max} karakter",
    word1: "Birinci sözcük", word2: "İkinci sözcük",
    code_title: "Kaynak kod", scope_function: "Fonksiyon", scope_file: "Tüm dosya",
    copy: "Kopyala", copied: "Kopyalandı", copy_failed: "Kopyalanamadı",
    code_where: "{file}, satır {a}–{b}", code_file: "{file}, {n} satır",
    groups: { words: "Sözcükler", roots: "Kökler", meaning: "Anlam", frequency: "Sıklık", structure: "Yapı" },
    samples: { article: "Makale", outline: "Yapılı belge", story: "Kısa öykü" },
    working: "İnceleniyor…",
    err_network: "Sunucu yanıt vermedi. Container’ın çalıştığını kontrol edin, sonra metni değiştirip yeniden deneyin.",
    err_server: "İnceleme sunucuda başarısız oldu (kod {code}). Daha kısa veya daha sade bir metin deneyin.",
    empty_text: "Yukarıya İngilizce bir metin yazın, yapıştırın ya da örneklerden birini seçin.",
    empty_pair: "Karşılaştırmak için yukarıya iki İngilizce sözcük girin.",
    empty_result: "Bu metinde eşleşen bir şey yok.",
    capped: "{total} sonucun ilk {shown} tanesi gösteriliyor.",
    ms: "{ms}\u00a0ms",
    families: { noun: "Adlar", verb: "Fiiller", adj: "Sıfatlar", adv: "Zarflar", num: "Sayılar", func: "İşlev sözcükleri ve noktalama" },
    kinds: { "Noun-Noun Phrase": "Ad + ad", "Adjective-Noun Phrase": "Sıfat + ad", "Determiner-Noun Phrase": "Belirleyici + ad", "Noun-Determiner-Noun Phrase": "Ad + bel. + ad", "Adverb-Adjective-Noun Phrase": "Zarf + sıfat + ad" },
    elements: { "Title": "Başlık", "Subheading": "Alt başlık", "List Item": "Liste ögesi", "Paragraph": "Paragraf" },
    content_only: "Masaüstü sürümündeki gibi, etiketlemeden önce gereksiz sözcükleri ve noktalamayı at",
    threshold: "En düşük benzerlik",
    only_changed: "Yalnızca değişen sözcükleri göster",
    s_tokens: "{n} token, {types} tanesi farklı",
    s_changed: "{n} tokenin {k} tanesi değişiyor",
    s_tagged: "{n} token etiketlendi",
    s_stop: "{n} sözcüğün {k} tanesi gereksiz sözcük",
    s_morph: "{n} çekimli sözcük bulundu",
    s_wordnet: "{n} anlam çifti WordNet’te ortak bir üst kavrama bağlanıyor",
    s_vector: "İki sözcük vektörünün kosinüs benzerliği",
    s_relations: "{n} sözcük çifti en az bu kadar benzer",
    s_density: "{w} sözcüğün {u} tanesi farklı: yoğunluk {d}",
    s_following: "{n} sözcüğün ardından başka bir sözcük geliyor",
    s_trigram: "{n} farklı üçlü",
    s_phrases: "{n} tamlama bulundu",
    s_structure: "{n} öge tanındı",
    cleaned: "Geriye kalan metin", tag_table: "Bu metindeki etiketler",
    h_word: "Sözcük", h_root: "Kök", h_suffix: "Ek", h_tag: "Etiket", h_meaning: "Anlamı", h_count: "Adet",
    h_sense1: "“{w}” anlamı", h_sense2: "“{w}” anlamı", h_similarity: "Benzerlik", h_follow: "Ardından gelenler", h_trigram: "Üçlü",
    h_before: "Öncesi", h_phrase: "Tamlama", h_after: "Sonrası", h_pattern: "Kalıp", h_word1: "Sözcük", h_word2: "İlişkili sözcük",
    irregular: "düzensiz biçim",
    missing: "Söz varlığında yok: {w}. Yazımı kontrol edin veya daha yaygın bir İngilizce sözcük deneyin.",
    no_relation: "İki sözcük de WordNet’te var, ancak anlamlarını birleştiren bir yol yok.",
    scale_low: "ilgisiz, 0", scale_high: "aynı, 1",
    arcs_label: "İlişkili sözcüklerin metin sırasına göre yay diyagramı", arcs_note: "En güçlü {n} çift, sözcüklerin metindeki sırasıyla. Bağlantılarını izlemek için bir sözcük seçin.",
    trigram_once: "Her üçlü bir kez geçiyor. Yinelenen kalıplar ancak daha uzun veya tekrarlı metinlerde ortaya çıkar.",
    sentences: ["1 cümle", "{n} cümle"],
    skipped: ["1 satır hiçbir kurala uymuyor. Beş veya daha az sözcüklü satırlar yalnızca başlık, alt başlık ya da liste ögesi olabilir.", "{n} satır hiçbir kurala uymuyor. Beş veya daha az sözcüklü satırlar yalnızca başlık, alt başlık ya da liste ögesi olabilir."],
    ops: {
      tokenize: ["Tokenlara ayırma", "Metni sözcüklere ve noktalama işaretlerine böler. Sonraki bütün adımlar bu birimlerle çalışır."],
      pos: ["Sözcük türü etiketleme", "Her tokene Penn Treebank etiketini verir; hangi sözcüğün ad, fiil veya niteleyici olduğunu gösterir."],
      stopwords: ["Gereksiz sözcük ayıklama", "“the” ve “of” gibi çok sık sözcüklerin üstünü çizer, içerik taşıyanları bırakır."],
      porter: ["Porter kök bulucu", "Ekleri kurallarla keser. Hızlı ama kabadır; çıkan gövde çoğu zaman gerçek bir sözcük değildir."],
      snowball: ["Snowball kök bulucu", "Porter’ın kendi algoritmasını gözden geçirdiği sürüm; İngilizce ekler için daha düzgün kurallar içerir."],
      lemma: ["Sözlük biçimine indirgeme", "Her sözcüğü WordNet’te arar ve sözlükteki biçimini verir; “went”, “go” olur."],
      morpheme: ["Biçimbirim çözümleme", "Çekimli sözcükleri kök ve ek olarak ayırır."],
      wordnet: ["WordNet benzerliği", "İki sözcüğün bütün anlamlarını Wu-Palmer puanıyla, yani WordNet hiyerarşisindeki yakınlıklarıyla karşılaştırır."],
      vector_pair: ["Sözcük vektörü benzerliği", "İki sözcüğü, Vikipedi ve haber metinlerinde birlikte geçtikleri sözcüklere göre, GloVe vektörleriyle karşılaştırır."],
      text_relations: ["Metindeki ilişkili sözcükler", "Metninizde GloVe vektörleri benzer yöne bakan sözcük çiftlerini bulur."],
      density: ["Sözcük yoğunluğu ve sıklığı", "İçerik sözcüklerinin kaç kez geçtiğini ve söz varlığının ne kadar çeşitli olduğunu hesaplar."],
      distribution: ["Ardından gelen sözcükler", "Gereksiz sözcükler atıldıktan sonra her sözcüğün hemen ardından gelenleri listeler."],
      trigram: ["Üçlü (trigram) sıklığı", "Art arda gelen her üç içerik sözcüğünü sayar."],
      phrases: ["Tamlama bulma", "Kısa ad öbeklerini etiket kalıplarından bulur ve bağlamlarıyla alt alta hizalar."],
      structure: ["Belge yapısı", "Her satırı başlık, alt başlık, liste ögesi veya paragraf olarak etiketler."],
    },
  },
};

const SAMPLES = {
  article: `Languages change because people use them. Children learn the words of their parents, but they also borrow new words from friends, songs and distant cities. Over several centuries these small changes grow, and speakers of one old language can no longer understand each other.

Linguists studied this process by comparing written records. They noticed that sound changes were surprisingly regular: when one consonant shifted in a common word, the same consonant usually shifted in every other word. This regular pattern allowed them to rebuild ancient languages that nobody had ever written down.

Modern researchers use computers for the same work. A computer reads millions of sentences, counts the words, and finds patterns that a human reader would miss. The computer does not understand the words, but the patterns it finds are often the beginning of a very good question.`,
  outline: `FIELD GUIDE TO A SMALL CORPUS

# Collecting the texts

A corpus is a collection of texts chosen for a clear purpose. Write down where every text came from, because a corpus without sources cannot be checked by anyone else.

* Choose texts from the same period
* Keep the original spelling and punctuation
* Record the author, the date and the place

# Cleaning the texts

Remove page numbers and running headers before counting anything. They repeat on every page, so they quickly become the most frequent words in the corpus.

- Save the raw files in a separate folder
- Test each cleaning rule on one short text

Further reading`,
  story: `The old lighthouse keeper climbed the narrow stairs every evening and lit the lamp. The sea was calm that night, but the wind had been rising since noon. He watched the small fishing boats returning to the harbour, one after another, until only one boat was missing.

He knew the boat and he knew the captain, his younger brother. The keeper rang the heavy bell, and he kept ringing it while the storm broke over the rocks. Near midnight a small light answered from the dark water. The old lighthouse keeper sat down on the cold floor and laughed.`,
};
