export default SimpleKeyboardInputMask;
/**
 * SimpleKeyboardInputMask
 *
 * Template-based input masking.
 *
 * Mask format:
 *   - The `placeholder` char marks fill slots (default "#")
 *   - All other chars are fixed separators (stay as-is)
 *   - The `regex` defines what characters are allowed in fill slots
 *   - Unfilled slots display the placeholder
 *
 * Examples:
 *   { mask: "###-###-####", regex: /[0-9]/ }
 *   { mask: "### ### ####", regex: /[0-9]/ }
 *   { mask: "####-####",    regex: /[a-zA-Z0-9]/, placeholder: "#" }
 *
 * Usage:
 *   keyboard.options.inputMask = {
 *     default: { mask: "###-###-####", regex: /[0-9]/ }
 *   };
 */
declare class SimpleKeyboardInputMask {
    init: (keyboard: any) => void;
}
