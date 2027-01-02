import SimpleKeyboard from "./components/Keyboard";
import Utilities from "./services/Utilities";
export interface SKWindow extends Window {
    SimpleKeyboardInstances?: any;
}
export interface KeyboardLayoutObject {
    [key: string]: string[];
}
export interface LayoutGeometryOptions {
    mode: "responsive" | "desktop" | "equal";
    gap?: number;
    minFontSize?: number;
    maxFontSize?: number;
    unassignedKeys?: "visible" | "hidden";
    observeResize?: boolean;
}
/**
 * Composition engine interface.
 * Implementations are provided by language-specific packages (e.g., simple-keyboard-layouts).
 */
export interface CompositionEngine {
    handleKey(button: string): {
        handled: boolean;
        action?: string;
        text?: string;
        remaining?: string;
    } | null;
    getState(): {
        hasInput: boolean;
        visiblePreedit?: string;
        choices?: {
            text: string;
            reading: string;
            hint: string;
        }[];
        active?: number;
        [key: string]: any;
    };
    getMode(): string;
    setMode(mode: string): void;
    commit(index?: number): boolean;
    clear(): void;
    destroy(): void;
    /** Whether a composition (preedit) is currently active. */
    isActive(): boolean;
    /** Cancel the current composition, discarding the preedit without committing. */
    cancel(): void;
    /** Register a callback for composition state changes (preedit + candidates). */
    setOnChange?(callback: (state: {
        hasInput: boolean;
        visiblePreedit?: string;
        choices?: {
            text: string;
            reading: string;
            hint: string;
        }[];
        active?: number;
        [key: string]: any;
    }) => void): void;
}
/**
 * The input mode for a Japanese composition IME.
 */
export type ImeInputMode = "romaji" | "hiragana" | "katakana";
/**
 * A single Japanese dictionary entry: [reading, text, rank, gloss, partOfSpeech].
 */
export type ImeDictionaryEntry = [string, string, number, string, string[]];
/**
 * Input method editor (IME) configuration.
 *
 * Two modes are supported:
 * - "candidates": the legacy prefix-match candidate system (a character
 *   suggestion shown on certain key presses).
 * - "composition": a full composition IME with a preedit line, input
 *   conversion (romaji→kana for Japanese, pinyin→hanzi for Chinese,
 *   jamo→syllable for Korean), candidate selection, and commit/undo.
 *
 * The composition mode is language-agnostic: the core provides the
 * CompositionEngine interface, and language-specific engines (Japanese
 * Composition, Chinese PinyinComposition, Korean HangulComposition)
 * are provided by simple-keyboard-layouts.
 *
 * The legacy top-level options (`enableLayoutCandidates`, `layoutCandidates`,
 * `layoutCandidatesPageSize`, `layoutCandidatesCaseSensitiveMatch`) remain as
 * deprecated aliases that map onto `ime` in "candidates" mode.
 */
export interface ImeOptions {
    /**
     * Enables the IME (default: false). When true, the IME is active in the
     * specified mode.
     */
    enabled?: boolean;
    /**
     * The IME mode. @default "candidates"
     */
    mode?: "candidates" | "composition";
    /**
     * The input mode for composition (default: "romaji"). "romaji" shows the
     * raw romaji input; "hiragana" shows converted hiragana; "katakana" shows
     * converted katakana.
     */
    inputMode?: ImeInputMode;
    /**
     * The Japanese dictionary for composition. An array of
     * [reading, text, rank, gloss, partOfSpeech] tuples.
     */
    dictionary?: ImeDictionaryEntry[];
    /**
     * When true, the IME auto-selects a kanji candidate (live kanji).
     * @default false
     */
    liveKanji?: boolean;
    /**
     * Character suggestions shown on certain key presses (candidates mode).
     */
    candidates?: {
        [key: string]: string;
    };
    /**
     * Size of the candidate list (candidates mode).
     */
    candidatesPageSize?: number;
    /**
     * Whether candidate match is case sensitive (candidates mode).
     */
    candidatesCaseSensitiveMatch?: boolean;
    /**
     * The composition engine instance (composition mode).
     * Provided by language-specific packages (e.g., simple-keyboard-layouts).
     */
    engine?: CompositionEngine;
}
export type KeyboardButtonTheme = {
    class: string;
    buttons: string;
} | null;
export interface KeyboardButtonAttributes {
    attribute: string;
    value: string;
    buttons?: string;
}
export interface KeyboardInput {
    [key: string]: string;
}
export type CandidateBoxParams = {
    utilities: Utilities;
    options: KeyboardOptions;
};
export type CandidateBoxShowParams = {
    candidateValue: string;
    targetElement: KeyboardElement;
    onSelect: (selectedCandidate: string, e: MouseEvent) => void;
};
export type CandidateBoxRenderParams = {
    candidateListPages: string[][];
    targetElement: KeyboardElement;
    pageIndex: number;
    nbPages: number;
    onItemSelected: (selectedCandidate: string, e: MouseEvent) => void;
};
export type KeyboardElement = HTMLDivElement | HTMLButtonElement;
export type KeyboardHandlerEvent = any;
export interface KeyboardButtonElements {
    [key: string]: KeyboardElement[];
}
export interface UtilitiesParams {
    getOptions: () => KeyboardOptions;
    getCaretPosition: () => number | null;
    getCaretPositionEnd: () => number | null;
    dispatch: any;
}
export interface PhysicalKeyboardParams {
    getOptions: () => KeyboardOptions;
    dispatch: any;
}
export interface KeyboardOptions {
    /**
     * Modify the keyboard layout.
     */
    layout?: KeyboardLayoutObject;
    /**
     * Specifies which layout should be used.
     */
    layoutName?: string;
    /** Opt-in, position-stable key sizing. False preserves legacy geometry.
     * Defaults: gap 6px, font 10–17px, visible unassigned keys, resize observation.
     */
    layoutGeometry?: false | LayoutGeometryOptions;
    /**
     * Replaces variable buttons (such as `{bksp}`) with a human-friendly name (e.g.: `backspace`).
     */
    display?: {
        [button: string]: string;
    };
    /**
     * By default, when you set the display property, you replace the default one. This setting merges them instead.
     */
    mergeDisplay?: boolean;
    /**
     * A prop to add your own css classes to the keyboard wrapper. You can add multiple classes separated by a space.
     */
    theme?: string;
    /**
     * A prop to add your own css classes to one or several buttons.
     */
    buttonTheme?: KeyboardButtonTheme[];
    /**
     * A prop to add your own attributes to one or several buttons.
     */
    buttonAttributes?: KeyboardButtonAttributes[];
    /**
     * Runs a `console.log` every time a key is pressed. Displays the buttons pressed and the current input.
     */
    debug?: boolean;
    /**
     * Specifies whether clicking the "ENTER" button will input a newline (`\n`) or not.
     */
    newLineOnEnter?: boolean;
    /**
     * Specifies whether clicking the "TAB" button will input a tab character (`\t`) or not.
     */
    tabCharOnTab?: boolean;
    /**
     * Allows you to use a single simple-keyboard instance for several inputs.
     */
    inputName?: string;
    /**
     * `number`: Restrains all of simple-keyboard inputs to a certain length. This should be used in addition to the input element’s maxlengthattribute.
     *
     * `{ [inputName: string]: number }`: Restrains simple-keyboard’s individual inputs to a certain length. This should be used in addition to the input element’s maxlengthattribute.
     */
    maxLength?: any;
    /**
     * When set to true, this option synchronizes the internal input of every simple-keyboard instance.
     */
    syncInstanceInputs?: boolean;
    /**
     * Enable highlighting of keys pressed on physical keyboard.
     */
    physicalKeyboardHighlight?: boolean;
    /**
     * Calls handler for a button highlighted by physicalKeyboardHighlight
     * In other words, this calls keyboard.handleButtonClicked(buttonName) on the highlighted button
     */
    physicalKeyboardHighlightPress?: boolean;
    /**
     * Trigger click on a button's element when using physicalKeyboardHighlightPress
     * In other words, this calls button.click() on the highlighted button
     */
    physicalKeyboardHighlightPressUseClick?: boolean;
    /**
     * Whether physicalKeyboardHighlightPress should use pointer events to trigger buttons.
     */
    physicalKeyboardHighlightPressUsePointerEvents?: boolean;
    /**
     * When true, physical left/right arrow keys navigate the IME candidate list
     * (composition mode) and Enter accepts the currently selected candidate. Only
     * active while a preedit exists; otherwise arrows move the caret normally.
     */
    physicalKeyboardCandidateArrows?: boolean;
    /**
     * Define the text color that the physical keyboard highlighted key should have.
     */
    physicalKeyboardHighlightTextColor?: string;
    /**
     * Define the background color that the physical keyboard highlighted key should have.
     */
    physicalKeyboardHighlightBgColor?: string;
    /**
     * Whether physicalKeyboardHighlight should use preventDefault to disable default browser actions.
     */
    physicalKeyboardHighlightPreventDefault?: boolean;
    /**
     * Calling preventDefault for the mousedown events keeps the focus on the input.
     */
    preventMouseDownDefault?: boolean;
    /**
     * Calling preventDefault for the mouseup events.
     */
    preventMouseUpDefault?: boolean;
    /**
     * Stops pointer down events on simple-keyboard buttons from bubbling to parent elements.
     */
    stopMouseDownPropagation?: boolean;
    /**
     * Stops pointer up events on simple-keyboard buttons from bubbling to parent elements.
     */
    stopMouseUpPropagation?: boolean;
    /**
     * Render buttons as a button element instead of a div element.
     */
    useButtonTag?: boolean;
    /**
     * A prop to ensure characters are always be added/removed at the end of the string.
     */
    disableCaretPositioning?: boolean;
    /**
     * Restrains input(s) change to the defined regular expression pattern.
     */
    inputPattern?: any;
    /**
     * Instructs simple-keyboard to use touch events instead of click events.
     */
    useTouchEvents?: boolean;
    /**
     * Enable useTouchEvents automatically when touch device is detected.
     */
    autoUseTouchEvents?: boolean;
    /**
     * Opt out of PointerEvents handling, falling back to the prior mouse event logic.
     */
    useMouseEvents?: boolean;
    /**
     * Disable button hold action.
     */
    disableButtonHold?: boolean;
    /**
     * Adds unicode right-to-left control characters to input return values.
     */
    rtl?: boolean;
    /**
     * Input method editor (IME) configuration. Supports two modes:
     * "candidates" (legacy prefix-match candidate system) and "composition"
     * (full Japanese IME with preedit, romaji→kana, and commit).
     */
    ime?: ImeOptions;
    /**
     * Enable input method editor candidate list support.
     * @deprecated Use `ime: { mode: "candidates" }` instead.
     */
    enableLayoutCandidates?: boolean;
    /**
     * Character suggestions to be shown on certain key presses.
     * @deprecated Use `ime.candidates` instead.
     */
    layoutCandidates?: {
        [key: string]: string;
    };
    /**
     * Exclude buttons from layout
     */
    excludeFromLayout?: {
        [key: string]: string[];
    };
    /**
     * Determines size of layout candidate list.
     * @deprecated Use `ime.candidatesPageSize` instead.
     */
    layoutCandidatesPageSize?: number;
    /**
     * Determines whether layout candidate match should be case sensitive.
     * @deprecated Use `ime.candidatesCaseSensitiveMatch` instead.
     */
    layoutCandidatesCaseSensitiveMatch?: boolean;
    /**
     * Disables the automatic normalization for selected layout candidates
     */
    disableCandidateNormalization?: boolean;
    /**
     * Enables onKeyPress triggering for layoutCandidate items
     */
    enableLayoutCandidatesKeyPress?: boolean;
    /**
     * Updates caret when selectionchange event is fired
     */
    updateCaretOnSelectionChange?: boolean;
    /**
     * When useMouseEvents is enabled, this option allows you to trigger a button click event on mousedown
     */
    clickOnMouseDown?: boolean;
    /**
     * Executes the callback function every time simple-keyboard is rendered (e.g: when you change layouts).
     */
    onRender?: (instance: SimpleKeyboard) => void;
    /**
     * Executes the callback function once simple-keyboard is rendered for the first time (on initialization).
     */
    onInit?: (instance: SimpleKeyboard) => void;
    /**
     * Retrieves the current input
     */
    onChange?: (input: string, e?: MouseEvent) => any;
    /**
     * Retrieves all inputs
     */
    onChangeAll?: (inputObj: KeyboardInput, e?: MouseEvent) => any;
    /**
     * Retrieves the pressed key
     */
    onKeyPress?: (button: string, e?: MouseEvent) => any;
    /**
     * Retrieves the released key
     */
    onKeyReleased?: (button: string, e?: MouseEvent) => any;
    /**
     * Executes the callback function before an input is about to be updated
     */
    beforeInputUpdate?: (instance: SimpleKeyboard) => void;
    /**
     * Module options can have any format
     */
    [name: string]: any;
}
