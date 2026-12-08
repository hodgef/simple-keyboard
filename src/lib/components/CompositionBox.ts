import Utilities from "../services/Utilities";
import { KeyboardOptions } from "./../interfaces";
import { Composition, CompositionState } from "../services/Composition";

interface CompositionBoxParams {
    utilities: Utilities;
    options: KeyboardOptions;
    composition: Composition;
}

/**
 * Renders the composition preedit line and candidate list above the keyboard.
 * Follows the same DOM conventions as CandidateBox (hg-* classes, prepend).
 */
class CompositionBox {
    utilities: Utilities;
    options: KeyboardOptions;
    composition: Composition;
    boxElement: HTMLDivElement | null = null;
    pageIndex = 0;
    pageSize: number;

    constructor({ utilities, options, composition }: CompositionBoxParams) {
        this.utilities = utilities;
        this.options = options;
        this.composition = composition;
        this.pageSize = options.ime?.candidatesPageSize || 5;
        Utilities.bindMethods(CompositionBox, this);
    }

    destroy() {
        if (this.boxElement) {
            this.boxElement.remove();
            this.boxElement = null;
            this.pageIndex = 0;
        }
    }

    /**
     * Render (or re-render) the preedit line and candidate list.
     */
    render(state: CompositionState, targetElement: HTMLElement) {
        if (!state.hasInput) {
            this.destroy();
            return;
        }

        this.boxElement?.remove();
        this.boxElement = document.createElement("div");
        this.boxElement.className = "hg-composition-box";

        // Preedit line
        const preedit = document.createElement("div");
        preedit.className = "hg-composition-preedit";
        preedit.textContent = state.visiblePreedit;
        this.boxElement.appendChild(preedit);

        // Candidate list
        const choices = state.choices;
        if (choices.length > 1) {
            const pages = this.utilities.chunkArray(choices, this.pageSize);
            const page = pages[Math.min(this.pageIndex, pages.length - 1)];
            const ul = document.createElement("ul");
            ul.className = "hg-composition-candidates";

            page.forEach((choice, index) => {
                const li = document.createElement("li");
                li.className = "hg-composition-candidate";
                if (index === state.active) li.classList.add("hg-composition-candidate-active");
                li.textContent = choice.text;
                if (choice.hint) {
                    const hint = document.createElement("span");
                    hint.className = "hg-composition-candidate-hint";
                    hint.textContent = choice.hint;
                    li.appendChild(hint);
                }
                li.onclick = () => {
                    this.composition.commit(index + this.pageIndex * this.pageSize);
                };
                ul.appendChild(li);
            });

            this.boxElement.appendChild(ul);

            // Pagination
            if (pages.length > 1) {
                const nav = document.createElement("div");
                nav.className = "hg-composition-pagination";
                const prev = document.createElement("button");
                prev.className = "hg-composition-prev";
                prev.textContent = "‹";
                prev.disabled = this.pageIndex === 0;
                prev.onclick = () => {
                    this.pageIndex = Math.max(0, this.pageIndex - 1);
                    this.render(state, targetElement);
                };
                const next = document.createElement("button");
                next.className = "hg-composition-next";
                next.textContent = "›";
                next.disabled = this.pageIndex >= pages.length - 1;
                next.onclick = () => {
                    this.pageIndex = Math.min(pages.length - 1, this.pageIndex + 1);
                    this.render(state, targetElement);
                };
                nav.appendChild(prev);
                nav.appendChild(next);
                this.boxElement.appendChild(nav);
            }
        }

        targetElement.prepend(this.boxElement);
    }
}

export default CompositionBox;
