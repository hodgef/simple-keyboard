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

class SimpleKeyboardInputMask {
  init = keyboard => {
    if (!keyboard.options.inputMask) {
      keyboard.options.inputMask = {};
    }

    keyboard.registerModule("inputMask", module => {
      module.fn = {};
      module._cache = new Map();

      // Default mask
      const inputName = keyboard.options.inputName || "default";
      if (!keyboard.options.inputMask[inputName]) {
        keyboard.options.inputMask[inputName] = {
          mask: "###-###-####",
          regex: /[0-9]/,
        };
      }

      if (!keyboard.options.disableCaretPositioning) {
        keyboard.options.disableCaretPositioning = true;
      }

      const getInputName = () => keyboard.options.inputName || "default";

      const getConfig = () => {
        const { inputMask } = keyboard.options;
        const config = inputMask?.[getInputName()] || null;
        if (config && !config.placeholder) config.placeholder = "#";
        return config;
      };

      /**
       * Parse mask into a slot array (cached).
       * placeholder char = fill slot, everything else = fixed.
       */
      const parseMask = (mask, placeholder) => {
        const key = mask + "|" + placeholder;
        if (module._cache.has(key)) return module._cache.get(key);

        const slots = [];
        let fillCount = 0;
        for (const ch of mask) {
          if (ch === placeholder) {
            slots.push({ type: "fill" });
            fillCount++;
          } else {
            slots.push({ type: "fixed", char: ch });
          }
        }

        const parsed = { slots, fillCount };
        module._cache.set(key, parsed);
        return parsed;
      };

      /**
       * Extract raw (user-typed) chars from a masked input string.
       * Walks slots in lockstep with the input: fill slots contribute, fixed are skipped.
       */
      const extractRaw = (maskedInput, parsed, regex) => {
        const raw = [];
        let inputIdx = 0;
        for (const slot of parsed.slots) {
          if (inputIdx >= maskedInput.length) break;
          if (slot.type === "fill") {
            const ch = maskedInput[inputIdx];
            if (ch.match(regex)) raw.push(ch);
            inputIdx++;
          } else {
            inputIdx++;
          }
        }
        return raw.join("");
      };

      /**
       * Build masked output from raw chars + parsed mask.
       * Always shows the full template structure.
       */
      const buildMasked = (raw, parsed, config) => {
        const { mask, placeholder } = config;
        
        // Empty input: show full template
        if (!raw) return mask;
        
        let result = "";
        let rawIdx = 0;

        for (const slot of parsed.slots) {
          if (slot.type === "fill") {
            if (rawIdx < raw.length) {
              result += raw[rawIdx++];
            } else {
              result += placeholder;
            }
          } else {
            result += slot.char;
          }
        }

        return result;
      };

      module.isMaskingEnabled = () => {
        const config = getConfig();
        return !!(config?.mask && config?.regex);
      };

      module.getInputMaskStr = () => {
        const config = getConfig();
        return config?.mask || "";
      };

      module.getInputMaskRegex = () => {
        const config = getConfig();
        return config?.regex || null;
      };

      module.isBksp = button =>
        button === "{bksp}" || button === "{backspace}";

      module.isCharAllowed = character => {
        const regex = module.getInputMaskRegex();
        return character && regex && !!character.match(regex);
      };

      /**
       * Core: compute the new masked input after a button press.
       */
      module.getMaskedInput = (button, input) => {
        const config = getConfig();
        if (!config) return input;

        const { mask, regex, placeholder } = config;
        const parsed = parseMask(mask, placeholder);

        let raw = extractRaw(input, parsed, regex);

        if (module.isBksp(button)) {
          raw = raw.slice(0, -1);
        } else if (button.match(regex)) {
          raw = raw + button;
        }

        raw = raw.slice(0, parsed.fillCount);

        return buildMasked(raw, parsed, config);
      };

      module.validateInputProposal = (inputProposal, caretPos) => {
        if (!inputProposal || typeof inputProposal !== "string") return false;
        return module.isCharAllowed(inputProposal[caretPos || 0]);
      };

      // --- Physical keyboard support ---

      module.onKeyPressed = e => {
        if (!module.isMaskingEnabled()) return;

        const isInputTarget = e.target.classList.contains("input");
        if (!isInputTarget) return;

        const layoutKey = keyboard.physicalKeyboard.getSimpleKeyboardLayoutKey(e);
        if (!layoutKey) return;

        const cleanKey = layoutKey.replace("numpad", "");
        const buttonElement =
          keyboard.getButtonElement(cleanKey) ||
          keyboard.getButtonElement(`{${cleanKey}}`);

        if (!buttonElement) return;

        const isFctBtn = buttonElement.classList.contains("hg-functionBtn");
        const formatted = isFctBtn ? `{${cleanKey}}` : cleanKey;

        if (isFctBtn && (cleanKey.includes("shift") || cleanKey.includes("caps")))
          return;

        keyboard.handleButtonClicked(formatted);
        e.target.value = keyboard.getInput();
      };

      module.initInputHandling = () => {
        document.addEventListener("keyup", module.onKeyPressed);
      };

      module.destroy = () => {
        document.removeEventListener("keyup", module.onKeyPressed);
      };

      // --- Hook into keyboard input pipeline ---

      module.fn.getUpdatedInput = keyboard.utilities.getUpdatedInput;
      keyboard.utilities.getUpdatedInput = (button, input, caretPos, caretPosEnd, moveCaret) => {
        if (module.isMaskingEnabled()) {
          return module.getMaskedInput(button, input);
        }
        return module.fn.getUpdatedInput(button, input, caretPos, caretPosEnd, moveCaret);
      };

      if (keyboard.options.inputMaskPhysicalKeyboardHandling) {
        module.initInputHandling();
      }
    });
  };
}

export default SimpleKeyboardInputMask;
