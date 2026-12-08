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
declare class CompositionBox {
    utilities: Utilities;
    options: KeyboardOptions;
    composition: Composition;
    boxElement: HTMLDivElement | null;
    pageIndex: number;
    pageSize: number;
    constructor({ utilities, options, composition }: CompositionBoxParams);
    destroy(): void;
    /**
     * Render (or re-render) the preedit line and candidate list.
     */
    render(state: CompositionState, targetElement: HTMLElement): void;
}
export default CompositionBox;
