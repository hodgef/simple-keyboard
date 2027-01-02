/**
 * Basic smoke tests for the keyNavigation module.
 */
import { setDOM, clearDOM } from "../../../../utils/TestUtility";
import SimpleKeyboardKeyNavigation from "../index.js";

beforeEach(() => {
  setDOM();
});

afterEach(() => {
  clearDOM();
});

describe("KeyNavigation module", () => {
  it("exports a class", () => {
    expect(SimpleKeyboardKeyNavigation).toBeTruthy();
    expect(typeof SimpleKeyboardKeyNavigation).toBe("function");
  });

  it("creates an instance with init method", () => {
    const module = new SimpleKeyboardKeyNavigation();
    expect(typeof module.init).toBe("function");
  });

  function makeKeyboard({ imeActive, candidateArrows }) {
    return {
      options: { enableKeyNavigation: true, physicalKeyboardCandidateArrows: candidateArrows, layoutName: "default" },
      composition: imeActive ? { isActive: () => true } : null,
      keyboardDOM: document.createElement("div"), // non-null so marker lookups don't throw on missing buttons
      registerModule(name, cb) { this._mod = {}; cb(this._mod); },
    };
  }

  function fire(mod, key) {
    const e = { key }; e.pd = false; e.preventDefault = () => { e.pd = true; }; e.stopPropagation = () => {}; 
    mod.onKeyDown(e); return e; }

  describe("IME candidate-arrow deferral", () => {
    it("defers Left/Right/Enter/space to core while an IME preedit is active", () => {
      const kb = makeKeyboard({ imeActive: true, candidateArrows: true });
      new SimpleKeyboardKeyNavigation().init(kb); const mod = kb._mod; 
      for (const key of ["ArrowLeft", "ArrowRight", "Enter", " "]) expect(fire(mod, key).pd).toBe(false); // deferred — no preventDefault/marker move/press here 
    }); 

    it("still navigates keys with arrows when no IME preedit is active", () => { 
      const kb = makeKeyboard({ imeActive: false, candidateArrows: true }); 
      new SimpleKeyboardKeyNavigation().init(kb); const mod = kb._mod; 
      expect(fire(mod, "ArrowRight").pd).toBe(true); // module handled it -> preventDefault 
    }); 

    it("keeps Up/Down marker navigation even while an IME preedit is active", () => { 
      const kb = makeKeyboard({ imeActive: true, candidateArrows: true }); 
      new SimpleKeyboardKeyNavigation().init(kb); const mod = kb._mod; 
      expect(fire(mod, "ArrowUp").pd).toBe(true); // Up still handled by the module 
    }); 

    it("does not defer when candidate arrows are disabled", () => { 
      const kb = makeKeyboard({ imeActive: true, candidateArrows: false }); 
      new SimpleKeyboardKeyNavigation().init(kb); const mod = kb._mod; 
      expect(fire(mod, "ArrowRight").pd).toBe(true); // arrows off -> module handles arrows normally 
    }); 
  }); 
}); 
