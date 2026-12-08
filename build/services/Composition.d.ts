import { ImeInputMode } from "../interfaces";
/** Kanji dictionary: hiragana reading → kanji candidates. */
export declare const getKanjiDict: () => {
    [reading: string]: string[];
} | null;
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
    getSelection(): {
        start: number | null;
        end: number | null;
    };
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
/**
 * Recompute from original Romaji, never repeatedly transliterate the output.
 * Trailing n remains provisional; nn explicitly resolves to one ん.
 */
export declare const getJapaneseReading: (raw: string, final?: boolean) => string;
/**
 * Preserve original Romaji for appended input (including nn disambiguation),
 * while allowing edits/paste directly in the visible Kana preedit.
 */
export declare const reconcileJapaneseEdit: (raw: string, visible: string) => string;
/** Fallback choices (reading, kanji dictionary, teaching examples, katakana) without a user dictionary. */
export declare const getConversionChoices: (raw: string) => ConversionChoice[];
/** POS-constrained reverse inflection: never guess verb class from a る ending. */
export declare const inflectedJapaneseChoices: (dictionary: JapaneseDictionary, reading: string) => DictionaryChoice[];
/**
 * Bounded beam segmentation, not a contextual language model. Unknown spans
 * remain Kana: do not manufacture a converted prefix followed by guessed text.
 * Spaces are optional Romaji reading boundaries, not Japanese output spaces.
 */
export declare const getJapaneseConversions: (dictionary: JapaneseDictionary | null, source: string) => DictionaryChoice[];
/** Index raw dictionary rows (reading path, text, rank, hint, pos[]) by reading. */
export type DictionaryRow = [string, string, number, string, string[]?];
export declare const indexJapaneseReadings: (rows: DictionaryRow[]) => JapaneseDictionary;
export declare class Composition {
    private raw;
    private mode;
    private active;
    private readingOnly;
    private liveKanji;
    private maxChoices;
    private dictionary;
    private target;
    private undoRecord;
    private onCommit?;
    private onCancel?;
    private onChange?;
    constructor(options?: CompositionOptions);
    /**
     * Process a key press. Returns what happened so the host can decide whether
     * to also run its normal insertion path:
     *  - "inserted":  the key advanced the preedit (host should NOT insert).
     *  - "committed": a candidate was committed (host should render + notify).
     *  - "cancelled": the composition was cancelled.
     *  - "noop":      the host should handle the key normally (insert it).
     */
    handleKey(key: string): "inserted" | "committed" | "cancelled" | "noop";
    edit(value: string): void;
    /** Reconcile a native-field edit with the romaji source. */
    reconcileEdit(visible: string): void;
    commit(index?: number): boolean;
    cancel(): void;
    undo(): boolean;
    setMode(mode: ImeInputMode): void;
    nextMode(): ImeInputMode;
    setDictionary(dictionary: JapaneseDictionary | null): void;
    setLiveKanji(value: boolean): void;
    getState(): CompositionState;
    getChoices(): ConversionChoice[];
    getPreedit(): string;
    getReading(): string;
    getMode(): ImeInputMode;
    isActive(): boolean;
    isConverted(): boolean;
    private choices;
    private autoSelectKanji;
    private emit;
}
export default Composition;
