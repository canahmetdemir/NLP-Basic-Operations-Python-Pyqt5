import json
import re
from collections import defaultdict, Counter
from functools import lru_cache
from pathlib import Path

from nltk.corpus import stopwords, wordnet as wn
from nltk.probability import FreqDist
from nltk.stem import PorterStemmer, SnowballStemmer, WordNetLemmatizer
from nltk.tag import PerceptronTagger
from nltk.tokenize import word_tokenize
from nltk.util import ngrams

from src.nlp_core.vectors import get_vectors

POS_TAGS_PATH = Path(__file__).resolve().parents[2] / "assets" / "pos_tags.json"


@lru_cache(maxsize=1)
def get_tagger():
    # nltk.pos_tag her çağrıda modeli diskten yeniden okur; tek örnek yeterlidir.
    return PerceptronTagger()


@lru_cache(maxsize=1)
def get_spacy():
    # spaCy yalnızca cümle sayımı istendiğinde yüklenir.
    import spacy
    return spacy.load("en_core_web_sm", exclude=["ner", "lemmatizer", "attribute_ruler"])


@lru_cache(maxsize=1)
def get_model():
    return Model()


class Model:
    def __init__(self):
        self.porter_stemmer = PorterStemmer()
        self.snowball_stemmer = SnowballStemmer("english")
        self.lemmatizer = WordNetLemmatizer()
        self.tag_dict = self.load_tag_dict()
        self.stop_words = set(stopwords.words('english'))
        
        
    def load_tag_dict(self):
        # Penn Treebank etiket tablosu yükleniyor ve bir sözlüğe dönüştürülüyor.
        rows = json.loads(POS_TAGS_PATH.read_text(encoding="utf-8"))
        return {row["tag"]: row["description"] for row in rows}
    
    def get_pos_tag(self, word):
        # Kelimenin POS etiketi alınıyor ve uygun WordNet POS etiketiyle eşleştiriliyor.
        tag = get_tagger().tag([word])[0][1]
        
        tag_dict = {
            'JJ': 'a', 'JJR': 'a', 'JJS': 'a',
            'NN': 'n', 'NNS': 'n', 'NNP': 'n', 'NNPS': 'n',
            'RB': 'r', 'RBR': 'r', 'RBS': 'r',
            'VB': 'v', 'VBD': 'v', 'VBG': 'v', 'VBN': 'v', 'VBP': 'v', 'VBZ': 'v',
        }
        
        return tag_dict.get(tag, 'n')

    def tokenize(self, text):
        return word_tokenize(text)
    
    def part_of_speech_tagging(self, text, content_only=True):
        # Metindeki kelimelerin POS etiketlerini ve açıklamalarını alır.
        # content_only=False: gereksiz kelimeler atılmaz, etiketleyici cümle bağlamını görür.
        tokens = self.tokenize(self.stopWords(text) if content_only else text)
        tagged = get_tagger().tag(tokens)
        return [(word, tag, self.tag_dict.get(tag, tag)) for word, tag in tagged]
    
    def apply_porter_stemmer(self, text):
        # Metindeki kelimeleri Porter Stemmer ile köklerine ayırır.
        tokens = self.tokenize(text)
        return [self.porter_stemmer.stem(token) for token in tokens]
    
    def apply_snowball_stemmer(self, text):
        # Metindeki kelimeleri Snowball Stemmer ile köklerine ayırır.
        tokens = self.tokenize(text)
        return [self.snowball_stemmer.stem(token) for token in tokens]
    
    def lemmatization(self, text):
        # Metindeki kelimeleri lemmatize eder.
        tokens = self.tokenize(text)
        lemma = []
        for token in tokens:
            pos = self.get_pos_tag(token)
            lemma.append(self.lemmatizer.lemmatize(token, pos))
        
        return lemma
    
    def mark_stopwords(self, text):
        # Noktalamayı atar ve her kelimenin gereksiz kelime olup olmadığını işaretler.
        text = re.sub(r'[^a-zA-Z0-9\s]', '', text)
        return [(word, word.lower() in self.stop_words) for word in word_tokenize(text)]

    def stopWords(self, text):
        # Metindeki gereksiz kelimeleri çıkarır ve temizler.
        return ' '.join(word for word, is_stop in self.mark_stopwords(text) if not is_stop)
    
    def morpheme_analysis(self, text):
        # Kelimelerin morfolojik analizini yapar.
        filtered_text = self.stopWords(text)
        tokens = word_tokenize(filtered_text)
        morphemes = []
        for word in tokens:
            pos = self.get_pos_tag(word)
            
            lemma = self.lemmatizer.lemmatize(word, pos)
            if lemma != word:
                morphemes.append((word, lemma, self.inflection_suffix(word, lemma)))
            
        return morphemes

    @staticmethod
    def inflection_suffix(word, lemma):
        # Kelimenin aldığı çekim ekini bulur; düzensiz biçimlerde (went -> go) None döner.
        if word.startswith(lemma):
            suffix = word[len(lemma):]
            if len(suffix) > 2 and suffix[0] == lemma[-1]:
                suffix = suffix[1:]      # running -> run + ing
            return suffix
        if lemma[-1] in 'ey' and word.startswith(lemma[:-1]):
            return word[len(lemma) - 1:] # studies -> study + ies, making -> make + ing
        return None

    def find_relationships(self, word1, word2):
        # İki kelime arasındaki ilişkileri bulur.
        synsets1 = wn.synsets(word1)
        synsets2 = wn.synsets(word2)

        relationships = []
        for syn1 in synsets1:
            for syn2 in synsets2:
                similarity = syn1.wup_similarity(syn2)
                if similarity is not None:
                    relationships.append((syn1, syn2, similarity))
        
        sorted_relationships = sorted(relationships, key=lambda x: -x[2])
        formatted_relationships = []

        for rel in sorted_relationships:
            syn1, syn2, similarity = rel
            formatted_relationships.append([
                syn1.name(),
                syn1.definition(),
                syn2.name(),
                syn2.definition(),
                round(similarity, 3)
            ])
        return formatted_relationships
    
    def find_similarity_using_model(self, word1, word2):
        # GloVe vektörleriyle iki kelime arasındaki kosinüs benzerliğini bulur.
        vectors = get_vectors()
        if word1 in vectors and word2 in vectors:
            return vectors.similarity(word1, word2)
        return None

    def find_word_relationships(self, text, threshold=0.50):
        # Metindeki kelimeler arasındaki ilişkileri bulur.
        vectors = get_vectors()
        # Temizleme, tokenizasyon ve tekrar eden kelimelerin ayıklanması
        tokens = [word for word in word_tokenize(text.lower()) if word.isalnum() and word not in self.stop_words]
        words = [word for word in dict.fromkeys(tokens) if word in vectors]
        if len(words) < 2:
            return []
        # Tüm kelime çiftlerinin benzerliği tek bir matris çarpımıyla hesaplanır
        matrix = vectors.unit_vectors(words)
        similarities = matrix @ matrix.T
        relationships = []
        for i in range(len(words)):
            for j in range(i + 1, len(words)):
                if similarities[i, j] > threshold:
                    relationships.append((words[i], words[j], float(similarities[i, j])))

        return sorted(relationships, key=lambda x: -x[2])
    
    def word_density(self, text):
        # Metindeki kelime yoğunluğunu hesaplar.
        tokens = self.tokenize(self.stopWords(text.lower()))
        freq = FreqDist(tokens)
        uniq_words = set(tokens)
        uniq_words_count = len(uniq_words)
        total_word_count = len(tokens)
        density = uniq_words_count / total_word_count if total_word_count else 0.0

        uniq_words_with_freq = sorted([(word, freq[word]) for word in uniq_words], key=lambda x: x[1], reverse=True)

        return uniq_words_count, density, uniq_words_with_freq

    def identify_phrases(self, text):
        # Metindeki tamlama yapıları tanımlar.
        tokens = word_tokenize(text)
        return [(' '.join(tokens[start:end]), phrase_type)
                for start, end, phrase_type in self.phrase_spans(tokens)]

    def phrase_spans(self, tokens):
        # Tamlamaların token dizisindeki başlangıç ve bitiş konumlarını bulur.
        patterns = [
            (('NN', 'NN'), "Noun-Noun Phrase"),
            (('JJ', 'NN'), "Adjective-Noun Phrase"),
            (('DT', 'NN'), "Determiner-Noun Phrase"),
            (('NN', 'DT', 'NN'), "Noun-Determiner-Noun Phrase"),
            (('RB', 'JJ', 'NN'), "Adverb-Adjective-Noun Phrase"),
        ]
        tags = [tag for _, tag in get_tagger().tag(tokens)]
        spans = []
        for start in range(len(tags)):
            for pattern, phrase_type in patterns:
                window = tags[start:start + len(pattern)]
                if len(window) == len(pattern) and all(tag.startswith(p) for tag, p in zip(window, pattern)):
                    spans.append((start, start + len(pattern), phrase_type))
        return spans
    
    def identify_structural_elements(self, text):
        # Metindeki yapısal ögeleri tanımlar. Başlık paragraf vs.
        structural_elements = []

        for line in text.split('\n'):
            line = line.strip()
            if not line:
                continue
            if line.isupper() and len(line.split()) < 10:
                structural_elements.append(("Title", line))
            elif line.startswith('#'):
                structural_elements.append(("Subheading", line))
            elif line.startswith(('*', '-')):
                structural_elements.append(("List Item", line))
            elif len(line.split()) > 5 and not line.startswith('>'):
                structural_elements.append(("Paragraph", line))
        
        return structural_elements

    def count_sentences(self, text):
        # spaCy ile bir paragraftaki cümle sayısını bulur.
        return sum(1 for _ in get_spacy()(text).sents)

    def word_distribution(self, text):
        # Kelimelerin dağılımını hesaplar.
        tokens = self.tokenize(self.stopWords(text.lower()))
        
        # Calculate the most common word following each word
        bigrams = list(ngrams(tokens, 2))
        following_words = defaultdict(lambda: FreqDist())
        for (first, second) in bigrams:
            following_words[first][second] += 1
        
        return following_words
    
    def trigram_analysis(self,text):
        # Metindeki trigram'ları analiz eder.
        tokens = self.tokenize(self.stopWords(text.lower()))
        
        trigrams = list(ngrams(tokens, 3))
        
        freq_dist = Counter(trigrams)
        sorted_freq_dist = freq_dist.most_common()
        
        return sorted_freq_dist
