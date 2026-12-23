import Utilities from "../services/Utilities";
import { KeyboardOptions, CompositionEngine } from "./../interfaces";
export interface SuggestionBarParams {
    utilities: Utilities;
    options: KeyboardOptions;
    composition?: CompositionEngine | null;
}
export interface SuggestionBarShowParams {
    /** Candidate strings (for candidates mode) or conversion choices (for composition mode). */
    candidates: string[];
    /** Preedit text (composition mode only). */
    preedit?: string;
    /** Which candidate is active (composition mode). */
    activeIndex?: number;
    /** Target element to prepend the bar to. */
    targetElement: HTMLElement;
    /** Called when a candidate is selected. */
    onSelect: (candidate: string, index: number, e: MouseEvent) => void;
}
/**
 * Unified iOS-inspired suggestion bar.
 *
 * Replaces both CandidateBox (prefix-match candidates) and CompositionBox
 * (IME preedit + candidates) with a single minimal horizontal strip.
 *
 * Design:
 * - Thin horizontal strip (~32px) above the keyboard
 * - Left: preedit text (underlined, iOS composition style) — composition mode only
 * - Right: candidates as a horizontal scrollable row (no prev/next buttons)
 * - Works for any language's candidate system
 * - Minimal vertical footprint
 */
declare class SuggestionBar {
    utilities: Utilities;
    options: KeyboardOptions;
    composition: CompositionEngine | null;
    barElement: HTMLDivElement | null;
    candidatesEl: HTMLDivElement | null;
    preeditEl: HTMLDivElement | null;
    chevronEl: HTMLDivElement | null;
    leftArrowEl: HTMLButtonElement | null;
    rightArrowEl: HTMLButtonElement | null;
    constructor({ utilities, options, composition }: SuggestionBarParams);
    /**
     * Ensure the bar element exists in the DOM.
     * Called once when the keyboard renders.
     * Only reserves space when suggestions are possible (IME or layoutCandidates enabled).
     */
    mount(targetElement: HTMLElement): void;
    destroy(): void;
    /**
     * Scroll the candidates container by one "page" (arrow direction).
     */
    private scrollCandidates;
    /**
     * Update left/right arrow visibility based on scroll position.
     */
    private updateArrows;
    /**
     * Update the bar content (candidates + optional preedit).
     * The bar element itself is never removed — only its children change.
     */
    show({ candidates, preedit, activeIndex, targetElement, onSelect }: SuggestionBarShowParams): void;
    /**
     * Show external suggestions (e.g. from a glide / swipe decoder).
     * Forces the bar visible (it is normally hidden unless IME composition or
     * layout candidates are enabled) and renders the candidate row, no preedit.
     * This lets non-IME input methods reuse the same library suggestion bar
     * instead of rendering their own suggestion UI.
     */
    showExternal(candidates: string[], targetElement: HTMLElement, onSelect: (candidate: string, index: number, e: MouseEvent) => void, activeIndex?: number): void;
    /**
     * Hide external suggestions. Clears the row and hides the bar, but only
     * when no composition engine is attached (so we don't clobber the IME UI).
     * Pass reserveSpace=true to keep the bar visible (empty) so layout doesn't shift.
     */
    hideExternal(reserveSpace?: boolean): void;
    /**
     * Clear the bar (empty candidates, hide preedit).
     * The bar element itself remains in the DOM.
     */
    clear(): void;
    /**
     * Render the composition state (convenience method for composition mode).
     */
    renderComposition(state: {
        hasInput: boolean;
        visiblePreedit?: string;
        choices?: {
            text: string;
            reading: string;
            hint: string;
        }[];
        active?: number;
        [key: string]: any;
    }, targetElement: HTMLElement): void;
}
export default SuggestionBar;
