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
class SuggestionBar {
    utilities: Utilities;
    options: KeyboardOptions;
    composition: CompositionEngine | null;
    barElement: HTMLDivElement | null = null;
    candidatesEl: HTMLDivElement | null = null;
    preeditEl: HTMLDivElement | null = null;
    chevronEl: HTMLDivElement | null = null;
    leftArrowEl: HTMLButtonElement | null = null;
    rightArrowEl: HTMLButtonElement | null = null;

    constructor({ utilities, options, composition }: SuggestionBarParams) {
        this.utilities = utilities;
        this.options = options;
        this.composition = composition || null;
        Utilities.bindMethods(SuggestionBar, this);
    }

    /**
     * Ensure the bar element exists in the DOM.
     * Called once when the keyboard renders.
     * Only reserves space when suggestions are possible (IME or layoutCandidates enabled).
     */
    mount(targetElement: HTMLElement) {
        if (this.barElement) return;

        this.barElement = document.createElement("div");
        this.barElement.className = "hg-suggestion-bar";

        // Check if suggestions are possible
        const ime = this.options.ime;
        const hasCandidates = this.options.layoutCandidates && Object.keys(this.options.layoutCandidates).length > 0;
        const suggestionsPossible = (ime && ime.mode === "composition") || hasCandidates;

        if (!suggestionsPossible) {
            // Hide the bar entirely — no space reserved
            this.barElement.style.display = "none";
        }

        // Preedit (composition mode) — hidden by default, clickable to commit reading
        this.preeditEl = document.createElement("div");
        this.preeditEl.className = "hg-suggestion-preedit";
        this.preeditEl.style.display = "none";
        this.preeditEl.style.cursor = "pointer";
        this.preeditEl.title = "Commit as reading";
        this.barElement.appendChild(this.preeditEl);

        // Candidates — horizontal scrollable row
        this.candidatesEl = document.createElement("div");
        this.candidatesEl.className = "hg-suggestion-candidates";
        this.candidatesEl.addEventListener("scroll", () => this.updateArrows(), { passive: true });
        this.barElement.appendChild(this.candidatesEl);

        // Left arrow — scroll candidates left
        this.leftArrowEl = document.createElement("button");
        this.leftArrowEl.className = "hg-suggestion-arrow hg-suggestion-arrow-left";
        this.leftArrowEl.textContent = "‹";
        this.leftArrowEl.type = "button";
        this.leftArrowEl.style.display = "none";
        this.leftArrowEl.onclick = () => this.scrollCandidates(-1);
        this.barElement.appendChild(this.leftArrowEl);

        // Right arrow — scroll candidates right
        this.rightArrowEl = document.createElement("button");
        this.rightArrowEl.className = "hg-suggestion-arrow hg-suggestion-arrow-right";
        this.rightArrowEl.textContent = "›";
        this.rightArrowEl.type = "button";
        this.rightArrowEl.style.display = "none";
        this.rightArrowEl.onclick = () => this.scrollCandidates(1);
        this.barElement.appendChild(this.rightArrowEl);

        targetElement.prepend(this.barElement);
    }

    destroy() {
        if (this.barElement) {
            this.barElement.remove();
            this.barElement = null;
            this.candidatesEl = null;
            this.preeditEl = null;
            this.leftArrowEl = null;
            this.rightArrowEl = null;
        }
    }

    /**
     * Scroll the candidates container by one "page" (arrow direction).
     */
    private scrollCandidates(direction: number) {
        if (!this.candidatesEl) return;
        const scrollAmount = this.candidatesEl.clientWidth * 0.8;
        this.candidatesEl.scrollBy({ left: direction * scrollAmount, behavior: "instant" });
        // Update arrow visibility after scroll
        setTimeout(() => this.updateArrows(), 100);
    }

    /**
     * Update left/right arrow visibility based on scroll position.
     */
    private updateArrows() {
        if (!this.candidatesEl || !this.leftArrowEl || !this.rightArrowEl) return;
        const el = this.candidatesEl;
        const canScrollLeft = el.scrollLeft > 0;
        const canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
        this.leftArrowEl.style.display = canScrollLeft ? "" : "none";
        this.rightArrowEl.style.display = canScrollRight ? "" : "none";
        if (this.barElement) {
            this.barElement.classList.toggle("hg-suggestion-bar-arrow-left", canScrollLeft);
        }
    }

    /**
     * Update the bar content (candidates + optional preedit).
     * The bar element itself is never removed — only its children change.
     */
    show({ candidates, preedit, activeIndex, targetElement, onSelect }: SuggestionBarShowParams) {
        if (!this.barElement) {
            this.mount(targetElement);
        }

        // Update preedit — clickable to commit the reading
        if (this.preeditEl) {
            if (preedit) {
                this.preeditEl.textContent = preedit;
                this.preeditEl.title = preedit;
                this.preeditEl.style.display = "";
                // Clicking the preedit commits the reading (index 0)
                this.preeditEl.onclick = (e: MouseEvent) => {
                    e.stopPropagation();
                    onSelect(preedit, 0, e);
                };
            } else {
                this.preeditEl.style.display = "none";
                this.preeditEl.onclick = null;
            }
        }

        // Update candidates
        if (this.candidatesEl) {
            this.candidatesEl.innerHTML = "";

            if (candidates && candidates.length) {
                candidates.forEach((candidate, index) => {
                    const btn = document.createElement("button");
                    btn.className = "hg-suggestion-item";
                    if (index === activeIndex) btn.classList.add("hg-suggestion-item-active");
                    btn.textContent = candidate;
                    btn.title = candidate;
                    btn.type = "button";

                    const getMouseEvent = () => {
                        const mouseEvent = new (this.options.useTouchEvents ? TouchEvent : MouseEvent)("click");
                        Object.defineProperty(mouseEvent, "target", {
                            value: btn,
                        });
                        return mouseEvent;
                    };

                    if (this.options.useTouchEvents) {
                        btn.ontouchstart = (e: any) => onSelect(candidate, index, e || getMouseEvent());
                    } else {
                        btn.onclick = (e = getMouseEvent() as MouseEvent) => onSelect(candidate, index, e);
                    }

                    this.candidatesEl!.appendChild(btn);
                });

                // Update arrow visibility
                this.updateArrows();

                // Keep the active candidate visible while navigating (physical ←/→).
                const activeBtn = this.candidatesEl.querySelector(".hg-suggestion-item-active");
                if (activeBtn && typeof (activeBtn as HTMLElement).scrollIntoView === "function") {
                    (activeBtn as HTMLElement).scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
                }
            } else {
                if (this.leftArrowEl) this.leftArrowEl.style.display = "none";
                if (this.rightArrowEl) this.rightArrowEl.style.display = "none";
            }
        }
    }

    /**
     * Show external suggestions (e.g. from a glide / swipe decoder).
     * Forces the bar visible (it is normally hidden unless IME composition or
     * layout candidates are enabled) and renders the candidate row, no preedit.
     * This lets non-IME input methods reuse the same library suggestion bar
     * instead of rendering their own suggestion UI.
     */
    showExternal(candidates: string[], targetElement: HTMLElement, onSelect: (candidate: string, index: number, e: MouseEvent) => void, activeIndex: number = 0) {
        if (!this.barElement) {
            this.mount(targetElement);
        }
        if (this.barElement) this.barElement.style.display = "";
        this.show({ candidates, targetElement, onSelect, activeIndex });
    }

    /**
     * Hide external suggestions. Clears the row and hides the bar, but only
     * when no composition engine is attached (so we don't clobber the IME UI).
     * Pass reserveSpace=true to keep the bar visible (empty) so layout doesn't shift.
     */
    hideExternal(reserveSpace: boolean = false) {
        this.clear();
        if (this.barElement && !this.composition) {
            this.barElement.style.display = reserveSpace ? "" : "none";
        }
    }

    /**
     * Clear the bar (empty candidates, hide preedit).
     * The bar element itself remains in the DOM.
     */
    clear() {
        if (this.preeditEl) {
            this.preeditEl.style.display = "none";
        }
        if (this.candidatesEl) {
            this.candidatesEl.innerHTML = "";
            this.candidatesEl.scrollLeft = 0;
        }
        if (this.chevronEl) {
            this.chevronEl.style.display = "none";
        }
        if (this.leftArrowEl) {
            this.leftArrowEl.style.display = "none";
        }
        if (this.rightArrowEl) {
            this.rightArrowEl.style.display = "none";
        }
    }

    /**
     * Render the composition state (convenience method for composition mode).
     */
    renderComposition(state: { hasInput: boolean; visiblePreedit?: string; choices?: { text: string; reading: string; hint: string }[]; active?: number; [key: string]: any }, targetElement: HTMLElement) {
        if (!state.hasInput) {
            this.clear();
            return;
        }

        // Filter out the romaji preedit from candidates to avoid duplicates,
        // but keep the hiragana form (user may want to explicitly select it).
        const preeditText = state.visiblePreedit || "";
        const candidates = (state.choices || [])
            .filter(c => c.text !== preeditText || c.hint?.startsWith("Hiragana"))
            .map(c => c.text);
        // Adjust activeIndex since we may have removed one candidate
        const removedIndex = (state.choices || []).findIndex(c => c.text === preeditText && !c.hint?.startsWith("Hiragana"));
        const adjustedActive = removedIndex >= 0 && removedIndex < (state.active || 0) 
            ? (state.active || 0) - 1 
            : (state.active || 0);

        this.show({
            candidates,
            preedit: preeditText,
            activeIndex: adjustedActive,
            targetElement,
            onSelect: (_candidate, index) => {
                // Map back to original index (accounting for removed preedit)
                // Only adjust if a candidate was actually removed
                const originalIndex = removedIndex >= 0 && index >= removedIndex ? index + 1 : index;
                this.composition?.commit(originalIndex);
            },
        });
    }
}

export default SuggestionBar;
