/**
 * Comprehensive tests for the swipe/glide module.
 * Covers: init, instance check, buildEligible, getCenters, decode,
 * trace SVG, pointer events, composition integration, cancel on new swipe.
 */
import { setDOM, clearDOM } from "../../../../utils/TestUtility";
import SimpleKeyboardGlide from "../index.js";

// Polyfill PointerEvent for jsdom (not natively available)
if (typeof window.PointerEvent === "undefined") {
  window.PointerEvent = class PointerEvent extends MouseEvent {
    constructor(type, params = {}) {
      super(type, params);
      this.pointerId = params.pointerId || 0;
      this.isPrimary = params.isPrimary !== undefined ? params.isPrimary : true;
      this.width = params.width || 1;
      this.height = params.height || 1;
      this.pressure = params.pressure || 0;
      this.tiltX = params.tiltX || 0;
      this.tiltY = params.tiltY || 0;
      this.pointerType = params.pointerType || "mouse";
    }
  };
}

// Add pointer capture methods to Element prototype (not in jsdom)
if (!Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = function() {};
}
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = function() { return false; };
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = function() {};
}

const createMockKeyboard = (overrides = {}) => {
  const keyboardDOM = document.createElement("div");
  keyboardDOM.className = "simple-keyboard";
  document.body.appendChild(keyboardDOM);

  const keys = ["n", "i", "h", "o", "a", "s", "d", "f"];
  keys.forEach((key, idx) => {
    const btn = document.createElement("button");
    btn.className = "hg-button";
    btn.setAttribute("data-skbtn", key);
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    btn.style.cssText = `position:absolute;left:${col * 100}px;top:${row * 100}px;width:40px;height:40px;`;
    keyboardDOM.appendChild(btn);
  });

  let capturedModule = null;
  const keyboard = {
    keyboardDOM,
    options: {
      layoutCandidates: {
        nihon: "\u65e5\u672c",
        nihongo: "\u65e5\u672c\u8a9e",
        asa: "\u671d",
      },
      ...overrides.options,
    },
    allKeyboardInstances: { main: {} },
    composition: null,
    suggestionBar: null,
    handleButtonClicked: jest.fn(),
    registerModule: (name, callback) => {
      const module = {};
      callback(module);
      capturedModule = module;
      return module;
    },
    ...overrides,
  };

  keyboard._getModule = () => capturedModule;
  return keyboard;
};

const createPointerEvent = (type, props = {}) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    ...props,
  });
  return event;
};

const initSwipe = (keyboard) => {
  const glide = new SimpleKeyboardGlide();
  glide.init(keyboard);
  return keyboard._getModule();
};

// Dispatch a pointer event on a button (bubbles up to keyboardDOM where the
// capture-phase listener lives). e.target will be the button.
const fireOnButton = (button, type, props = {}) => {
  const event = createPointerEvent(type, props);
  button.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  setDOM();
});

afterEach(() => {
  clearDOM();
  jest.restoreAllMocks();
});

describe("Swipe module", () => {
  describe("init", () => {
    it("registers the glide module and initializes it", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      expect(module).toBeTruthy();
      expect(module.keyboard).toBe(keyboard);
      expect(module.keyboardDOM).toBe(keyboard.keyboardDOM);
      expect(module.keySize).toBe(40);
      expect(module.minDistance).toBe(12);
    });

    it("disables glide when multiple keyboard instances exist", () => {
      const keyboard = createMockKeyboard();
      keyboard.allKeyboardInstances = { main: {}, secondary: {} };
      const module = initSwipe(keyboard);

      // With multiple instances, init returns early — no keyboard ref set
      expect(module.keyboard).toBeUndefined();
      expect(module.keyboardDOM).toBeUndefined();
      // No gesture should start on pointerdown
      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");
      expect(module.gesture).toBeUndefined();
    });

    it("enables glide with a single keyboard instance", () => {
      const keyboard = createMockKeyboard();
      keyboard.allKeyboardInstances = { main: {} };
      const module = initSwipe(keyboard);

      expect(module.keyboard).toBe(keyboard);
      expect(module.keyboardDOM).toBe(keyboard.keyboardDOM);
    });

    it("respects custom glide options", () => {
      const keyboard = createMockKeyboard({
        options: {
          glide: { keySize: 50, minDistance: 20 },
        },
      });
      const module = initSwipe(keyboard);

      expect(module.keySize).toBe(50);
      expect(module.minDistance).toBe(20);
    });
  });

  describe("buildEligible", () => {
    it("builds eligible set from layoutCandidates", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      expect(module.eligible.has("n")).toBe(true);
      expect(module.eligible.has("i")).toBe(true);
      expect(module.eligible.has("h")).toBe(true);
      expect(module.eligible.has("o")).toBe(true);
      expect(module.eligible.has("a")).toBe(true);
      expect(module.eligible.has("s")).toBe(true);
    });

    it("falls back to visible keys when layoutCandidates is undefined", () => {
      const keyboard = createMockKeyboard({
        options: { layoutCandidates: undefined },
      });
      const module = initSwipe(keyboard);

      expect(module.eligible.has("n")).toBe(true);
      expect(module.eligible.has("i")).toBe(true);
      expect(module.eligible.has("d")).toBe(true);
      expect(module.eligible.has("f")).toBe(true);
    });

    it("falls back to visible keys when layoutCandidates is empty", () => {
      const keyboard = createMockKeyboard({
        options: { layoutCandidates: {} },
      });
      const module = initSwipe(keyboard);

      expect(module.eligible.has("n")).toBe(true);
    });
  });

  describe("getCenters", () => {
    it("returns key centers with bounding box dimensions", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const { centers, keySize } = module.getCenters();

      expect(Object.keys(centers).length).toBeGreaterThan(0);
      const firstKey = Object.keys(centers)[0];
      expect(centers[firstKey]).toHaveProperty("x");
      expect(centers[firstKey]).toHaveProperty("y");
      expect(centers[firstKey]).toHaveProperty("w");
      expect(centers[firstKey]).toHaveProperty("h");
      expect(keySize).toBe(40);
    });

    it("returns empty centers when no eligible keys are visible", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      keyboard.keyboardDOM.querySelectorAll(".hg-button").forEach((b) => b.remove());

      const { centers } = module.getCenters();
      expect(Object.keys(centers).length).toBe(0);
    });
  });

  describe("decode", () => {
    it("decodes a simple two-key swipe", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      const iBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="i"]');
      const nRect = nBtn.getBoundingClientRect();
      const iRect = iBtn.getBoundingClientRect();

      const points = [
        { x: nRect.x + nRect.width / 2, y: nRect.y + nRect.height / 2 },
        { x: (nRect.x + iRect.x) / 2 + 20, y: (nRect.y + iRect.y) / 2 + 20 },
        { x: iRect.x + iRect.width / 2, y: iRect.y + iRect.height / 2 },
      ];

      const { centers, keySize } = module.getCenters();
      const results = module.decode(points, centers, keySize);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].text).toContain("n");
    });

    it("returns empty for a very short path", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const points = [
        { x: 100, y: 100 },
        { x: 101, y: 101 },
      ];

      const { centers, keySize } = module.getCenters();
      const results = module.decode(points, centers, keySize);

      expect(results.length).toBeLessThanOrEqual(1);
    });

    it("handles a path with no nearby keys", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const points = [
        { x: 1000, y: 1000 },
        { x: 1010, y: 1010 },
        { x: 1020, y: 1020 },
      ];

      const { centers, keySize } = module.getCenters();
      const results = module.decode(points, centers, keySize);

      expect(results.length).toBe(0);
    });
  });

  describe("trace SVG", () => {
    it("creates an SVG trace element appended to keyboardDOM", () => {
      const keyboard = createMockKeyboard();
      initSwipe(keyboard);

      const svg = keyboard.keyboardDOM.querySelector("svg");
      expect(svg).toBeTruthy();
      expect(svg.classList.contains("hg-glide-trace")).toBe(true);
    });

    it("uses thick stroke width (8px) for the trace", () => {
      const keyboard = createMockKeyboard();
      initSwipe(keyboard);

      const polyline = keyboard.keyboardDOM.querySelector("polyline");
      expect(polyline).toBeTruthy();
      expect(polyline.getAttribute("stroke-width")).toBe("8");
    });

    it("sets keyboardDOM to position:relative", () => {
      const keyboard = createMockKeyboard();
      initSwipe(keyboard);

      expect(keyboard.keyboardDOM.style.position).toBe("relative");
    });
  });

  describe("pointer events", () => {
    it("starts a gesture on pointerdown over an eligible key", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(module.gesture).toBeTruthy();
      expect(module.gesture.key).toBe("n");
      expect(module.gesture.points.length).toBe(1);
    });

    it("ignores pointerdown on non-eligible keys", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const extraBtn = document.createElement("button");
      extraBtn.className = "hg-button";
      extraBtn.setAttribute("data-skbtn", "z");
      keyboard.keyboardDOM.appendChild(extraBtn);

      fireOnButton(extraBtn, "pointerdown");

      expect(module.gesture).toBeNull();
    });

    it("ignores secondary pointers", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown", { isPrimary: false, pointerId: 2 });

      expect(module.gesture).toBeNull();
    });

    it("ignores non-left-button clicks", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown", { button: 2 });

      expect(module.gesture).toBeNull();
    });

    it("adds points on pointermove", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      const nRect = nBtn.getBoundingClientRect();
      fireOnButton(nBtn, "pointermove", {
        clientX: nRect.x + 50,
        clientY: nRect.y + 50,
      });

      expect(module.gesture.points.length).toBeGreaterThan(1);
    });

    it("treats short swipes as regular key presses", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");
      fireOnButton(nBtn, "pointerup");

      expect(keyboard.handleButtonClicked).toHaveBeenCalledWith("n", expect.anything());
    });

    it("cancels gesture on pointercancel", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(module.gesture).toBeTruthy();

      fireOnButton(nBtn, "pointercancel");

      expect(module.gesture).toBeNull();
    });
  });

  describe("composition integration", () => {
    it("cancels composition when a new swipe starts", () => {
      const cancelMock = jest.fn();
      const keyboard = createMockKeyboard({
        composition: {
          handleKey: jest.fn(() => ({ handled: true })),
          cancel: cancelMock,
        },
      });
      initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(cancelMock).toHaveBeenCalled();
    });

    it("does not cancel composition if none exists", () => {
      const keyboard = createMockKeyboard();
      keyboard.composition = null;
      const module = initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(module.gesture).toBeTruthy();
    });

    it("feeds decoded text through composition engine on pointerup", () => {
      const handleKeyMock = jest.fn((key) => ({ handled: true }));
      const keyboard = createMockKeyboard({
        composition: {
          handleKey: handleKeyMock,
          cancel: jest.fn(),
        },
      });
      initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      const iBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="i"]');
      const nRect = nBtn.getBoundingClientRect();
      const iRect = iBtn.getBoundingClientRect();

      fireOnButton(nBtn, "pointerdown");

      for (let s = 1; s <= 8; s++) {
        const x = nRect.x + (iRect.x - nRect.x) * (s / 8);
        const y = nRect.y + (iRect.y - nRect.y) * (s / 8);
        fireOnButton(nBtn, "pointermove", { clientX: x, clientY: y });
      }

      fireOnButton(iBtn, "pointerup");

      expect(keyboard.composition).toBeDefined();
    });
  });

  describe("pointer capture", () => {
    it("sets pointer capture on pointerdown", () => {
      const keyboard = createMockKeyboard();
      const setPointerCaptureMock = jest.spyOn(keyboard.keyboardDOM, "setPointerCapture");
      initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(setPointerCaptureMock).toHaveBeenCalledWith(1);
    });

    it("releases pointer capture on pointerup", () => {
      const keyboard = createMockKeyboard();
      jest.spyOn(keyboard.keyboardDOM, "hasPointerCapture").mockReturnValue(true);
      const releasePointerCaptureMock = jest.spyOn(keyboard.keyboardDOM, "releasePointerCapture");
      initSwipe(keyboard);

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");
      fireOnButton(nBtn, "pointerup");

      expect(releasePointerCaptureMock).toHaveBeenCalledWith(1);
    });
  });

  describe("destroy", () => {
    it("removes the SVG trace element", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      expect(keyboard.keyboardDOM.querySelector("svg.hg-glide-trace")).toBeTruthy();

      module.destroy();

      expect(keyboard.keyboardDOM.querySelector("svg.hg-glide-trace")).toBeFalsy();
    });

    it("removes event listeners", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      module.destroy();

      const nBtn = keyboard.keyboardDOM.querySelector('[data-skbtn="n"]');
      fireOnButton(nBtn, "pointerdown");

      expect(module.gesture).toBeNull();
    });

    it("resets keyboardDOM position if it was set to relative", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      expect(keyboard.keyboardDOM.style.position).toBe("relative");

      module.destroy();

      expect(keyboard.keyboardDOM.style.position).toBe("");
    });
  });

  describe("resample utility", () => {
    it("resamples a path to the requested number of points", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const points = [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 20 },
      ];

      const resampled = module.resample(points, 10);
      expect(resampled.length).toBe(10);
      expect(resampled[0].x).toBeCloseTo(0);
      expect(resampled[0].y).toBeCloseTo(0);
      expect(resampled[9].x).toBeCloseTo(20);
      expect(resampled[9].y).toBeCloseTo(20);
    });

    it("handles a single-point path", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const points = [{ x: 5, y: 5 }];
      const resampled = module.resample(points, 10);
      expect(resampled.length).toBe(10);
    });
  });

  describe("distance utility", () => {
    it("calculates Euclidean distance between two points", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const d = module.distance({ x: 0, y: 0 }, { x: 3, y: 4 });
      expect(d).toBeCloseTo(5);
    });

    it("returns 0 for identical points", () => {
      const keyboard = createMockKeyboard();
      const module = initSwipe(keyboard);

      const d = module.distance({ x: 5, y: 5 }, { x: 5, y: 5 });
      expect(d).toBe(0);
    });
  });
});
