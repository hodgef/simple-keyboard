import { toHiragana, toKatakana } from "wanakana";
import { ImeInputMode } from "../interfaces";

/**
 * Framework-neutral Japanese composition engine.
 *
 * Owns the preedit reading, romaji→kana, candidate generation, commit /
 * cancel / undo, and input modes. It is driven by the keyboard's key-press
 * path (see `handleKey`) and exposes state for rendering (`getState`).
 * It has no React or DOM dependency: the host (simple-keyboard core or a
 * framework binding) supplies a `CompositionTarget` for the committed input
 * and renders the returned state.
 */

export interface ConversionChoice {
    text: string;
    reading: string;
    hint: string;
}

export interface DictionaryChoice extends ConversionChoice {
    rank: number;
    pos?: string[];
}

export type JapaneseDictionary = Map<string, DictionaryChoice[]>;

/** Host-provided access to the committed input the composition targets. */
export interface CompositionTarget {
    getText(): string;
    getSelection(): { start: number | null; end: number | null };
    /** Insert text at the current caret via the keyboard's normal path. */
    insert(text: string): void;
    /** Replace the whole input (used by undo). */
    setInput(text: string): void;
    setSelection(start: number | null, end: number | null): void;
    getInputName(): string;
}

export interface CompositionState {
    raw: string;
    reading: string;
    finalizedReading: string;
    choices: ConversionChoice[];
    active: number;
    mode: ImeInputMode;
    converted: boolean;
    readingOnly: boolean;
    visiblePreedit: string;
    hasInput: boolean;
}

export interface CompositionOptions {
    inputMode?: ImeInputMode;
    dictionary?: JapaneseDictionary | null;
    liveKanji?: boolean;
    maxChoices?: number;
    target?: CompositionTarget;
    onCommit?: (text: string, choice: ConversionChoice) => void;
    onCancel?: () => void;
    onChange?: (state: CompositionState) => void;
}

const HAN = /[\u3400-\u9fff]/;

/**
 * English hints for the most common kanji, used to enrich candidates from
 * the bundled dictionary. Only the top ~100 most frequent characters
 * are included to keep the bundle small.
 */
const kanjiHints: { [kanji: string]: string } = {
    "一": "one", "二": "two", "三": "three", "四": "four", "五": "five",
    "六": "six", "七": "seven", "八": "eight", "九": "nine", "十": "ten",
    "百": "hundred", "千": "thousand", "万": "ten-thousand", "億": "hundred-million",
    "人": "person", "大": "big", "小": "small", "中": "middle", "上": "up",
    "下": "down", "左": "left", "右": "right", "前": "front", "後": "back",
    "日": "sun/day", "月": "moon/month", "年": "year", "時": "time",
    "水": "water", "火": "fire", "木": "tree", "金": "metal/gold",
    "土": "earth", "山": "mountain", "川": "river", "海": "sea",
    "花": "flower", "草": "grass", "虫": "insect", "鳥": "bird",
    "魚": "fish", "犬": "dog", "猫": "cat", "馬": "horse",
    "車": "car", "道": "road", "街": "street", "町": "town",
    "国": "country", "家": "house", "校": "school", "学": "learn",
    "生": "life", "死": "death", "心": "heart", "思": "think",
    "知": "know", "見": "see", "聞": "hear", "言": "speak",
    "書": "write", "読": "read", "食": "eat", "飲": "drink",
    "走": "run", "行": "go", "来": "come", "入": "enter",
    "出": "exit", "開": "open", "閉": "close", "始": "start",
    "終": "end", "長": "long", "短": "short", "高": "high",
    "低": "low", "新": "new", "古": "old", "良": "good",
    "悪": "bad", "美": "beautiful", "強": "strong", "弱": "weak",
    "早": "early", "遅": "late", "速": "fast",
    "今": "now", "明日": "tomorrow", "昨日": "yesterday", "今日": "today",
    "何": "what", "誰": "who", "どこ": "where", "いつ": "when",
    "なぜ": "why", "どう": "how", "何故": "reason", "理由": "reason",
    "必要": "necessary", "可能": "possible", "重要": "important",
    "問題": "problem", "答え": "answer", "質問": "question", "意見": "opinion",
    "仕事": "work", "勉強": "study", "練習": "practice", "試験": "exam",
    "先生": "teacher", "学生": "student", "友達": "friend", "家族": "family",
    "父": "father", "母": "mother", "子": "child", "兄弟": "siblings",
    "男": "man", "女": "woman",
    "世界": "world", "地球": "earth", "空": "sky", "天": "heaven",
    "地": "ground", "風": "wind", "雨": "rain",
    "雪": "snow", "雲": "cloud", "雷": "thunder", "光": "light",
    "暗": "dark", "色": "color", "赤": "red", "青": "blue",
    "黄": "yellow", "白": "white", "黒": "black", "緑": "green",
};

/** Small authored teaching examples for multi-syllable words not well covered by the dictionary. */
const examples: { [reading: string]: [string, string][] } = {
    にほん: [["日本", "Japan"]], にほんご: [["日本語", "Japanese language"]],
    がっこう: [["学校", "school"]], きょう: [["今日", "today"]],
    ねこ: [["猫", "cat"]], いぬ: [["犬", "dog"]],
    みず: [["水", "water"]], ひと: [["人", "person"]],
    やま: [["山", "mountain"]], かわ: [["川", "river"]],
    はな: [["花", "flower"], ["鼻", "nose"]],
    はし: [["橋", "bridge"], ["箸", "chopsticks"], ["端", "edge"]],
    あめ: [["雨", "rain"], ["飴", "candy"]],
    たべる: [["食べる", "to eat"]], のむ: [["飲む", "to drink"]],
    いく: [["行く", "to go"]], みる: [["見る", "to see"]],
    せんせい: [["先生", "teacher"]], ともだち: [["友達", "friend"]],
    ありがとう: [["ありがとう", "thank you"]],
    いま: [["今", "now"]],
    あした: [["明日", "tomorrow"]], きのう: [["昨日", "yesterday"]],
    ねる: [["寝る", "to sleep"]], 起きる: [["起きる", "to wake up"]],
    する: [["する", "to do"]], できる: [["できる", "can do"]],
    ほしい: [["欲しい", "want"]], いる: [["いる", "to exist"]],
};

/**
 * Recompute from original Romaji, never repeatedly transliterate the output.
 * Trailing n remains provisional; nn explicitly resolves to one ん.
 */
export const getJapaneseReading = (raw: string, final = false): string => {
    // Spaced Romaji commonly spells particles by pronunciation. Preserve わ/え/お
    // for isolated syllables; interpret only whole tokens in a multiword phrase.
    const phrase = raw.trim().split(/[ \t\u3000]+/).length > 1
        ? raw.replace(/(^|[ \t\u3000])(wa|e|o)(?=[ \t\u3000]|$)/gi, (_, space, particle) => space + ({ wa: "ha", e: "he", o: "wo" } as Record<string, string>)[particle.toLowerCase()])
        : raw;
    const text = phrase.toLowerCase()
        .replace(/([うかきくけこさしすせそたちつてとはひふへほウカキクケコサシスセソタチツテトハヒフヘホ])゛/g, "$1\u3099")
        .replace(/([はひふへほハヒフヘホ])゜/g, "$1\u309a")
        .normalize("NFC");
    if (!final && /nn$/.test(text)) return toHiragana(text.slice(0, -1));
    if (!final && /n$/.test(text)) return toHiragana(text.slice(0, -1)) + "n";
    if (final && /nn$/.test(text)) return toHiragana(text.slice(0, -1));
    return toHiragana(text);
};

/**
 * Preserve original Romaji for appended input (including nn disambiguation),
 * while allowing edits/paste directly in the visible Kana preedit.
 */
export const reconcileJapaneseEdit = (raw: string, visible: string): string => {
    const previous = getJapaneseReading(raw);
    if (visible.startsWith(previous)) return raw + visible.slice(previous.length);
    if (previous.startsWith(visible)) {
        for (let end = raw.length - 1; end >= 0; end--) {
            const prefix = raw.slice(0, end);
            if (getJapaneseReading(prefix) === visible) return prefix;
        }
    }
    // Mid-string replacement becomes mixed Kana/Romaji source, preserving the
    // user's actual edit instead of guessing reverse transliteration.
    return visible;
};

/** Fallback choices (reading, kanji dictionary, teaching examples, katakana) without a user dictionary. */
export const getConversionChoices = (raw: string): ConversionChoice[] => {
    if (!raw) return [];
    const reading = getJapaneseReading(raw, true);
    const choices: ConversionChoice[] = [
        { text: reading, reading, hint: "Hiragana · keep your reading" },
    ];
    // Add teaching examples (multi-syllable words)
    for (const [text, hint] of (examples[reading] || [])) {
        choices.push({ text, reading, hint });
    }
    choices.push({ text: toKatakana(reading), reading, hint: "Katakana" });
    return choices.filter((choice, index) => choices.findIndex(other => other.text === choice.text) === index);
};

// ---------------------------------------------------------------------------
// Morphology: POS-constrained reverse inflection + bounded beam segmentation.
// ---------------------------------------------------------------------------

type Rule = { lemma: string; surface: string; textLemma: string; textSurface: string; pos: string };
const rules: Rule[] = [];
const add = (pos: string, lemma: string, surface: string, textLemma = lemma, textSurface = surface) => {
    if (surface) rules.push({ pos, lemma, surface, textLemma, textSurface });
};
const progressive = ["いる", "る", "いた", "た", "います", "ます", "いました", "ました", "いない", "ない", "いなかった", "いません", "ません", "いませんでした", "ませんでした", "いて", "いれば", "いたい", "おく", "おいた", "しまう", "しまった"];
const verb = (pos: string, lemma: string, stem: string, negative: string, te: string, past: string, conditional: string, volitional: string) => {
    [stem + "ます", stem + "ました", stem + "ません", stem + "ませんでした", stem + "ましょう", stem + "たい", stem + "たかった", stem + "たくない", negative + "ない", negative + "なかった", negative + "なくて", negative + "なければ", te, past, past + "ら", past + "り", conditional, volitional].forEach(surface => add(pos, lemma, surface));
    progressive.forEach(suffix => add(pos, lemma, te + suffix));
};
verb("v1", "る", "", "", "て", "た", "れば", "よう");
for (const [pos, end, a, i, te, past, e, o] of [
    ["v5u", "う", "わ", "い", "って", "った", "え", "お"],
    ["v5k", "く", "か", "き", "いて", "いた", "け", "こ"],
    ["v5k-s", "く", "か", "き", "って", "った", "け", "こ"],
    ["v5g", "ぐ", "が", "ぎ", "いで", "いだ", "げ", "ご"],
    ["v5s", "す", "さ", "し", "して", "した", "せ", "そ"],
    ["v5t", "つ", "た", "ち", "って", "った", "て", "と"],
    ["v5n", "ぬ", "な", "に", "んで", "んだ", "ね", "の"],
    ["v5b", "ぶ", "ば", "び", "んで", "んだ", "べ", "ぼ"],
    ["v5m", "む", "ま", "み", "んで", "んだ", "め", "も"],
    ["v5r", "る", "ら", "り", "って", "った", "れ", "ろ"],
]) verb(pos, end, i, a, te, past, e + "ば", o + "う");

const suru = ["する", "します", "しました", "しません", "しませんでした", "しましょう", "しない", "しなかった", "しなくて", "したい", "したかった", "したくない", "して", "した", "したら", "したり", "すれば", "しよう", ...progressive.map(suffix => "して" + suffix)];
for (const pos of ["vs", "vs-i", "vs-s"]) {
    suru.forEach(surface => add(pos, "する", surface));
    // Verbal nouns such as 勉強 have no する in the source spelling.
    suru.forEach(surface => add(pos, "", surface));
}
for (const surface of ["さない", "さなかった", "さなくて"]) add("vs-s", "する", surface);
const kuru = [
    ["きます", "ます"], ["きました", "ました"], ["きません", "ません"], ["きませんでした", "ませんでした"],
    ["こない", "ない"], ["こなかった", "なかった"], ["こなくて", "なくて"], ["こよう", "よう"],
    ["きたい", "たい"], ["きたかった", "たかった"], ["きて", "て"], ["きた", "た"], ["きたら", "たら"], ["くれば", "れば"],
    ...progressive.map(suffix => ["きて" + suffix, "て" + suffix]),
];
kuru.forEach(([reading, text]) => add("vk", "くる", reading, "る", text));
for (const surface of ["かった", "くない", "くなかった", "くて", "ければ", "かったら", "くありません", "くありませんでした", "いです", "かったです"])
    add("adj-i", "い", surface);
for (const pos of ["n", "adj-na"])
    for (const surface of ["です", "でした", "ではない", "ではありません", "じゃない", "じゃなかった", "だった", "なら", "なので", "なのに"])
        add(pos, "", surface);

const hasKanji = (text: string) => HAN.test(text);
const particles = new Set(["は", "が", "を", "に", "へ", "と", "で", "も", "の", "ね", "よ", "か", "な", "や", "から", "まで", "より", "だけ", "ので", "のに", "けど", "そして", "でも", "です", "ます", "。", "、", "！", "？", "!", "?"]);

/** POS-constrained reverse inflection: never guess verb class from a る ending. */
export const inflectedJapaneseChoices = (dictionary: JapaneseDictionary, reading: string): DictionaryChoice[] => {
    const found: DictionaryChoice[] = [...(dictionary.get(reading) || [])];
    for (const rule of rules) {
        if (!reading.endsWith(rule.surface)) continue;
        const stem = reading.slice(0, -rule.surface.length);
        for (const choice of dictionary.get(stem + rule.lemma) || []) {
            if (!choice.pos?.includes(rule.pos) || !choice.text.endsWith(rule.textLemma) || !hasKanji(choice.text)) continue;
            // For noun-based suru rules only nouns without an existing する suffix.
            if (!rule.lemma && rule.pos.startsWith("vs") && choice.reading.endsWith("する")) continue;
            const text = (rule.textLemma ? choice.text.slice(0, -rule.textLemma.length) : choice.text) + rule.textSurface;
            if (!found.some(other => other.text === text)) found.push({ ...choice, text, reading, rank: choice.rank - 0.35, hint: choice.hint + " · inflected" });
        }
    }
    return found.sort((a, b) => b.rank - a.rank);
};

/**
 * Bounded beam segmentation, not a contextual language model. Unknown spans
 * remain Kana: do not manufacture a converted prefix followed by guessed text.
 * Spaces are optional Romaji reading boundaries, not Japanese output spaces.
 */
export const getJapaneseConversions = (dictionary: JapaneseDictionary | null, source: string): DictionaryChoice[] => {
    const tokens = source.trim().split(/[ \t\u3000]+/);
    const reading = tokens.join("");
    if (!dictionary || !reading || reading.length > 80 || !/^[ぁ-ゖー。、！？!?]+$/.test(reading)) return [];
    const memo = new Map<string, DictionaryChoice[]>();
    const lookup = (part: string) => {
        if (!memo.has(part)) memo.set(part, inflectedJapaneseChoices(dictionary, part));
        return memo.get(part)!;
    };
    const direct = lookup(reading);
    // Do not split a recognized word/inflection into unrelated homophones.
    if (direct.some(choice => hasKanji(choice.text))) return direct.slice(0, 24);
    const boundaries = new Set([0]);
    let boundary = 0;
    tokens.forEach(token => { boundary += token.length; boundaries.add(boundary); });
    type Path = { text: string; score: number; segments: number };
    const paths: Path[][] = Array.from({ length: reading.length + 1 }, () => []);
    paths[0] = [{ text: "", score: 0, segments: 0 }];
    for (let start = 0; start < reading.length; start++) {
        if (!paths[start].length) continue;
        for (let end = start + 1; end <= Math.min(reading.length, start + 32); end++) {
            // Honor supplied word boundaries, but permit joining adjacent tokens
            // (ai + shiteru). Never split watashi + wa into wata + shiwa.
            if (tokens.length > 1 && (!boundaries.has(start) || !boundaries.has(end))) continue;
            const part = reading.slice(start, end);
            const options = lookup(part).slice(0, 4).map(choice => ({ text: choice.text, score: (hasKanji(choice.text) ? 4 : 1.5) * part.length + choice.rank - 6 }));
            if (particles.has(part)) options.unshift({ text: part, score: 2 * part.length });
            if (!options.length) continue;
            const target = paths[end];
            for (const path of paths[start]) for (const option of options) {
                const text = path.text + option.text, score = path.score + option.score;
                const previous = target.find(other => other.text === text);
                if (previous) { if (score > previous.score) { previous.score = score; previous.segments = path.segments + 1; } }
                else target.push({ text, score, segments: path.segments + 1 });
            }
            target.sort((a, b) => b.score - a.score); target.splice(4);
        }
    }
    const segmented = paths[reading.length].filter(path => path.segments > 1 && hasKanji(path.text)).map(path => ({ text: path.text, reading, rank: 0, hint: "Phrase · dictionary + conjugation rules" }));
    return [...direct, ...segmented].filter((choice, index, array) => array.findIndex(other => other.text === choice.text) === index).slice(0, 24);
};

/** Index raw dictionary rows (reading path, text, rank, hint, pos[]) by reading. */
export type DictionaryRow = [string, string, number, string, string[]?];
export const indexJapaneseReadings = (rows: DictionaryRow[]): JapaneseDictionary => {
    const index: JapaneseDictionary = new Map();
    rows.forEach(([path, text, rank, hint, pos]) => {
        const reading = toHiragana(path);
        if (!/^[ぁ-ゖー]+$/.test(reading) || !text) return;
        const choices = index.get(reading) || [];
        const previous = choices.find(choice => choice.text === text);
        if (previous) { previous.rank = Math.max(previous.rank, rank); previous.pos = [...new Set([...(previous.pos || []), ...(pos || [])])]; }
        else choices.push({ text, reading, hint: hint || "Dictionary form", rank, pos });
        index.set(reading, choices);
    });
    index.forEach(choices => choices.sort((a, b) => b.rank - a.rank));
    return index;
};

// ---------------------------------------------------------------------------
// The composition state machine.
// ---------------------------------------------------------------------------

interface UndoRecord {
    before: string;
    beforeStart: number | null;
    beforeEnd: number | null;
    after: string;
    caret: number | null;
    inputName: string;
}

export class Composition {
    private raw = "";
    private mode: ImeInputMode;
    private active = 0;
    private readingOnly = false;
    private liveKanji: boolean;
    private maxChoices: number;
    private dictionary: JapaneseDictionary | null;
    private target: CompositionTarget | null;
    private undoRecord: UndoRecord | null = null;
    private onCommit?: (text: string, choice: ConversionChoice) => void;
    private onCancel?: () => void;
    private onChange?: (state: CompositionState) => void;

    constructor(options: CompositionOptions = {}) {
        this.mode = options.inputMode || "hiragana";
        this.liveKanji = options.liveKanji !== false;
        this.maxChoices = options.maxChoices || 24;
        this.dictionary = options.dictionary || new Map();
        this.target = options.target || null;
        this.onCommit = options.onCommit;
        this.onCancel = options.onCancel;
        this.onChange = options.onChange;
    }

    // --- Key handling (driven by the keyboard's key-press path) ---

    /**
     * Process a key press. Returns what happened so the host can decide whether
     * to also run its normal insertion path:
     *  - "inserted":  the key advanced the preedit (host should NOT insert).
     *  - "committed": a candidate was committed (host should render + notify).
     *  - "cancelled": the composition was cancelled.
     *  - "noop":      the host should handle the key normally (insert it).
     */
    handleKey(key: string): { handled: boolean; action?: string } | null {
        if (key === "{bksp}" || key === "{backspace}") {
            if (this.raw) {
                // If converted to kanji, revert to reading AND delete last char
                if (this.isConverted()) {
                    this.readingOnly = true;
                    this.active = 0;
                    const remaining = Array.from(this.getPreedit()).slice(0, -1).join("");
                    if (remaining) {
                        this.edit(reconcileJapaneseEdit(this.raw, remaining));
                    } else {
                        this.cancel();
                    }
                    return { handled: true, action: "inserted" };
                }
                // Delete last character from the reading
                const remaining = Array.from(this.getPreedit()).slice(0, -1).join("");
                if (remaining) {
                    this.edit(this.mode === "romaji" ? remaining : reconcileJapaneseEdit(this.raw, remaining));
                } else {
                    this.cancel();
                }
                return { handled: true, action: "inserted" };
            }
            return { handled: false };
        }
        if (key === "{space}") {
            if (this.raw) {
                if (this.mode === "romaji" || (/[a-z]/i.test(this.raw) && !/[ \t\u3000]$/.test(this.raw))) this.edit(this.raw + " ");
                else this.active = (this.active + 1) % this.choices().length;
                this.emit();
                return { handled: true, action: "inserted" };
            }
            return { handled: false };
        }
        if (key === "{enter}") {
            if (this.raw) { this.commit(); return { handled: true, action: "committed" }; }
            return { handled: false };
        }
        if (key === "{convert}") {
            this.readingOnly = false;
            this.active = (this.active + 1) % Math.max(1, this.choices().length);
            this.emit();
            return { handled: true, action: "inserted" };
        }
        if (key === "{nonconvert}") {
            this.readingOnly = true;
            this.active = 0;
            this.emit();
            return { handled: true, action: "inserted" };
        }
        // Navigate candidates without committing ({next}/{prev}) — used by physical ←/→ when enabled in core. Only meaningful while a preedit exists; otherwise pass through so arrows move the caret normally. active === -1 means the preedit/reading itself is selected — it sits left of candidate 0 and is NOT part of choices(), so ← from candidate 0 lands on it and Enter commits the reading. The list wraps circularly as [preedit(-1), cand0, cand1, …]. 
        if (key === "{next}" || key === "{prev}") {
            if (!this.raw) return { handled: false };
            const len = Math.max(1, this.choices().length);
            if (key === "{next}") {
                this.active = this.active === -1 ? 0 : (this.active + 1) % len; 
            } else { 
                this.active = this.active === -1 ? len - 1 : (this.active === 0 ? -1 : this.active - 1); 
            } 
            this.emit(); 
            return { handled: true, action: "inserted" }; 
        } 
        if (key && !/[{}]/.test(key)) {
            this.edit(this.raw + key);
            return { handled: true, action: "inserted" };
        }
        return { handled: false };
    }

    // --- Direct edits (from a preedit text field) ---

    edit(value: string): void {
        this.raw = value;
        this.active = 0;
        this.readingOnly = false;
        this.autoSelectKanji();
        this.emit();
    }

    /** Reconcile a native-field edit with the romaji source. */
    reconcileEdit(visible: string): void {
        this.edit(this.mode === "romaji" ? visible : reconcileJapaneseEdit(this.raw, visible));
    }

    // --- Commit / cancel / undo ---

    commit(index = this.active): boolean {
        const choices = this.choices();
        let choice;
        if (index === -1) {
            // Committing the preedit/reading itself (reached via ← from the first candidate). Insert exactly what the preedit shows.
            const reading = this.getState().visiblePreedit || getJapaneseReading(this.raw) || this.raw;
            choice = { text: reading, reading, hint: "Reading" };
        } else {
            choice = choices[index] || choices[0];
        }
        if (!choice || !this.raw) return false;
        const target = this.target;
        if (target) {
            const before = target.getText();
            const sel = target.getSelection();
            target.setSelection(sel.start, sel.end);
            target.insert(choice.text);
            const after = target.getText();
            if (after === before) return false;
            const caret = target.getSelection().start;
            this.undoRecord = { before, beforeStart: sel.start, beforeEnd: sel.end, after, caret, inputName: target.getInputName() };
        } else {
            this.undoRecord = null;
        }
        this.raw = "";
        this.active = 0;
        this.readingOnly = false;
        this.emit();
        if (this.onCommit) this.onCommit(choice.text, choice);
        return true;
    }

    cancel(): void {
        this.raw = "";
        this.active = 0;
        this.readingOnly = false;
        this.emit();
        if (this.onCancel) this.onCancel();
    }

    undo(): boolean {
        const record = this.undoRecord;
        const target = this.target;
        if (!record || !target) return false;
        if (target.getText() !== record.after || target.getInputName() !== record.inputName) return false;
        const sel = target.getSelection();
        if (sel.start !== record.caret || sel.end !== record.caret) return false;
        target.setInput(record.before);
        target.setSelection(record.beforeStart, record.beforeEnd);
        this.undoRecord = null;
        this.emit();
        return true;
    }

    // --- Modes ---

    setMode(mode: ImeInputMode): void {
        if (mode === this.mode) return;
        this.mode = mode;
        this.active = 0;
        this.readingOnly = false;
        this.emit();
    }

    nextMode(): ImeInputMode {
        const next: ImeInputMode = this.mode === "hiragana" ? "romaji" : "hiragana";
        this.setMode(next);
        return next;
    }

    // --- Configuration ---

    setDictionary(dictionary: JapaneseDictionary | null): void {
        this.dictionary = dictionary;
        this.emit();
    }

    setLiveKanji(value: boolean): void {
        this.liveKanji = value;
        if (!value) this.active = 0;
        this.emit();
    }

    // --- State accessors (for rendering) ---

    getState(): CompositionState {
        const reading = getJapaneseReading(this.raw);
        const finalizedReading = getJapaneseReading(this.raw, true);
        const choices = this.choices();
        const visibleChoice = choices[this.active];
        const converted = this.isConverted();
        const visiblePreedit = this.mode === "romaji" ? this.raw
            : this.mode === "katakana" ? toKatakana(reading)
            : reading;
        return {
            raw: this.raw,
            reading,
            finalizedReading,
            choices,
            active: this.active,
            mode: this.mode,
            converted,
            readingOnly: this.readingOnly,
            visiblePreedit,
            hasInput: !!this.raw,
        };
    }

    getChoices(): ConversionChoice[] { return this.choices(); }
    getPreedit(): string { return this.getState().visiblePreedit; }
    getReading(): string { return getJapaneseReading(this.raw); }
    getMode(): ImeInputMode { return this.mode; }
    isActive(): boolean { return !!this.raw; }
    isConverted(): boolean {
        return this.mode === "hiragana" && this.liveKanji && !this.readingOnly && HAN.test(this.choices()[this.active]?.text || "");
    }

    // --- Internals ---

    private choices(): ConversionChoice[] {
        const reading = getJapaneseReading(this.raw);
        const finalizedReading = getJapaneseReading(this.raw, true);
        if (this.mode === "romaji") {
            // In romaji mode, generate kanji candidates from the romaji input
            // so users can type "nihon" and select "日本"
            // Prioritize kanji over the reading
            const fallback = getConversionChoices(this.raw);
            const lexical = getJapaneseConversions(this.dictionary, finalizedReading);
            const romajiChoice: ConversionChoice = { text: this.raw, reading: this.raw, hint: "Romaji · keep as typed" };
            // Put kanji/lexical candidates first, then the reading, then romaji
            const merged = [...lexical, ...fallback, romajiChoice]
                .filter((choice, index, array) => array.findIndex(other => other.text === choice.text) === index)
                .slice(0, this.maxChoices);
            return merged;
        }
        if (this.mode === "katakana") return this.raw ? [{ text: toKatakana(finalizedReading), reading: finalizedReading, hint: "Katakana" }] : [];
        const fallback = getConversionChoices(this.raw);
        const lexical = getJapaneseConversions(this.dictionary, finalizedReading);
        // Add raw romaji as a candidate so users can keep text in romaji (e.g. "Don Quijote")
        const romajiChoice: ConversionChoice = { text: this.raw, reading: this.raw, hint: "Romaji · keep as typed" };
        const merged = [...fallback.slice(0, 1), ...lexical, ...fallback.slice(1), romajiChoice]
            .filter((choice, index, array) => array.findIndex(other => other.text === choice.text) === index)
            .slice(0, this.maxChoices);
        return merged;
    }

    private autoSelectKanji(): void {
        if (this.mode !== "hiragana" || !this.liveKanji || this.readingOnly) return;
        // Single-syllable input (e.g. "ka" -> か): keep the reading selected so what you typed stays highlighted and deprioritize kanji autoselect — only auto-jump to a kanji for multi-syllable words (e.g. "nihon" -> にほん -> 日本). Count morae in the reading (choices[0] is always the reading); long-vowel marks are not morae.
        const reading = this.choices()[0]?.text || "";
        const moraCount = Array.from(reading).filter((ch) => /[ぁ-ゖ]/.test(ch)).length;
        if (moraCount <= 1) return;
        const index = this.choices().findIndex(choice => HAN.test(choice.text));
        if (index >= 0) this.active = index;
    }

    private emit(): void {
        if (this.onChange) this.onChange(this.getState());
    }
}

export default Composition;
