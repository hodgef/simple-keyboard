export default SimpleKeyboardGlide;
/**
 * Glide module — swipe across letters to form words.
 * Decodes the swipe path against the keyboard's layoutCandidates
 * and shows suggestions via the SuggestionBar.
 *
 * Enable with: { glide: true } or { glide: { words: [...], keySize: 40 } }
 */
declare class SimpleKeyboardGlide {
    init: (keyboard: any) => void;
}
