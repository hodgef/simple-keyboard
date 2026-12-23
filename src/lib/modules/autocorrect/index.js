import FuzzySet from "fuzzyset.js";

class SimpleKeyboardAutocorrect {
  init = keyboard => {
    if (!keyboard.options.autocorrectDict) {
      keyboard.options.autocorrectDict = [
        "the", "be", "to", "of", "and", "a", "in", "that", "have", "i",
        "it", "for", "not", "on", "with", "he", "as", "you", "do", "at",
        "this", "but", "his", "by", "from", "they", "we", "say", "her", "or",
        "would", "there", "all", "can", "will", "one", "now", "if", "will",
        "just", "like", "about", "who", "make", "when", "use", "no", "into",
        "how", "time", "up", "more", "so", "what", "know", "people", "than",
        "new", "them", "see", "want", "because", "some", "could", "other",
        "come", "these", "well", "way", "even", "think", "also", "back",
        "after", "very", "much", "should", "only", "our", "over", "such",
        "where", "why", "good", "any", "may", "down", "here", "then", "your",
        "give", "most", "us", "hello", "world", "test", "example", "keyboard",
        "typing", "input", "output", "letter", "word", "sentence", "paragraph"
      ];
    }

    keyboard.registerModule("autocorrect", module => {
      module.setDictionary = wordsArray => {
        module.wordBank = FuzzySet(wordsArray);
      };
      module.setDictionary(keyboard.options.autocorrectDict);

      module.fn = {};
      module.fn.getUpdatedInput = keyboard.utilities.getUpdatedInput;

      const imeActive = () => {
        const ime = keyboard.options.ime;
        return !!(ime && ime.mode === "composition" && keyboard.composition && keyboard.composition.isActive());
      };

      const getTargetEl = () => {
        return keyboard.keyboardDOM?.parentElement || null;
      };

      /**
       * Get the current word being typed (last word before caret).
       */
      const getCurrentWord = (input) => {
        const words = input.split(" ");
        return words[words.length - 1] || "";
      };

      /**
       * Look up fuzzy matches for a word. Returns top N candidates
       * (excluding the word itself).
       */
      const getSuggestions = (word) => {
        if (!word || word.length < 2) return [];
        const results = module.wordBank.get(word);
        if (!results || !results.length) return [];
        return results
          .slice(0, 5)
          .map(r => r[1])
          .filter(w => w !== word);
      };

      /**
       * Show or hide suggestions in the SuggestionBar.
       * Always reserves space (bar stays visible) to prevent layout shift.
       */
      const updateSuggestions = (suggestions) => {
        if (!keyboard.suggestionBar) return;
        const target = getTargetEl();
        if (!target) return;

        if (suggestions.length && !imeActive()) {
          keyboard.suggestionBar.showExternal(
            suggestions,
            target,
            (selected) => {
              // User clicked a specific candidate
              applyCorrection(selected);
              keyboard.suggestionBar.hideExternal(true);
            },
            0
          );
        } else {
          keyboard.suggestionBar.hideExternal(true);
        }
      };

      /**
       * Replace the current word with the corrected version.
       */
      const applyCorrection = (correctedWord) => {
        const input = keyboard.getInput();
        const words = input.split(" ");
        for (let i = words.length - 1; i >= 0; i--) {
          if (words[i]) {
            words[i] = correctedWord;
            break;
          }
        }
        const newInput = words.join(" ");
        keyboard.setInput(newInput);
        keyboard.setCaretPosition(newInput.length);
        if (typeof keyboard.options.onChange === "function") {
          keyboard.options.onChange(newInput);
        }
      };

      /**
       * Hook into the input pipeline: after every character update,
       * recompute suggestions for the current word.
       */
      module.fn.handleButtonClicked = keyboard.handleButtonClicked;

      // Reserve suggestion bar space immediately (prevents layout shift)
      const reserveSpace = () => {
        if (!keyboard.suggestionBar || !keyboard.keyboardDOM) return;
        const target = keyboard.keyboardDOM.parentElement;
        if (!target) return;
        keyboard.suggestionBar.showExternal([], target, () => {}, 0);
      };
      reserveSpace();
      const prevOnRender = keyboard.onRender;
      keyboard.onRender = () => {
        if (prevOnRender) prevOnRender();
        reserveSpace();
      };

      keyboard.handleButtonClicked = (button, opts) => {
        if (imeActive()) return;

        const hotkey = keyboard.options.autocorrectHotkey || "{space}";
        const isSpace = button === hotkey;

        // Capture the current word BEFORE processing the button
        const inputBefore = keyboard.getInput();
        const wordBefore = getCurrentWord(inputBefore);
        const suggestions = getSuggestions(wordBefore);

        // Let the normal pipeline process the button first
        module.fn.handleButtonClicked(button, opts);

        // On space: auto-accept top suggestion, then hide bar
        if (isSpace && suggestions.length) {
          applyCorrection(suggestions[0]);
          updateSuggestions([]);
        } else if (!isSpace) {
          // On any other key: show live suggestions
          const inputAfter = keyboard.getInput();
          const wordAfter = getCurrentWord(inputAfter);
          updateSuggestions(getSuggestions(wordAfter));
        } else {
          // Space with no suggestions: just hide
          updateSuggestions([]);
        }
      };
    });
  };
}

export default SimpleKeyboardAutocorrect;
