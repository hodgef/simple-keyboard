/**
 * Comprehensive tests for the SuggestionBar component.
 * Covers: mount, destroy, show, showExternal, hideExternal, clear,
 * renderComposition, scrollCandidates, updateArrows.
 */
import SuggestionBar from "../SuggestionBar";
import Utilities from "../../services/Utilities";
import { setDOM, clearDOM } from "../../../utils/TestUtility";

const createBar = (options = {}) => {
  const utilities = {
    getOptions: jest.fn(),
    getCaretPosition: jest.fn(),
    getCaretPositionEnd: jest.fn(),
    dispatch: jest.fn(),
    bindMethods: jest.fn(),
  };
  const bar = new SuggestionBar({
    utilities,
    options: {
      useMouseEvents: true,
      ...options,
    },
    composition: options.composition || null,
  });
  return bar;
};

const createTarget = () => {
  const target = document.createElement("div");
  target.className = "simple-keyboard";
  document.body.appendChild(target);
  return target;
};

beforeEach(() => {
  setDOM();
});

afterEach(() => {
  clearDOM();
  jest.restoreAllMocks();
});

describe("SuggestionBar", () => {
  describe("constructor", () => {
    it("initializes with null bar elements", () => {
      const bar = createBar();
      expect(bar.barElement).toBeNull();
      expect(bar.candidatesEl).toBeNull();
      expect(bar.preeditEl).toBeNull();
    });

    it("stores the composition engine", () => {
      const mockComposition = { commit: jest.fn() };
      const bar = createBar({ composition: mockComposition });
      expect(bar.composition).toBe(mockComposition);
    });
  });

  describe("mount", () => {
    it("creates the bar element and prepends it to the target", () => {
      const bar = createBar();
      const target = createTarget();

      bar.mount(target);

      expect(bar.barElement).toBeTruthy();
      expect(bar.barElement.classList.contains("hg-suggestion-bar")).toBe(true);
      expect(target.firstChild).toBe(bar.barElement);
    });

    it("creates preedit, candidates, and arrow elements", () => {
      const bar = createBar();
      const target = createTarget();

      bar.mount(target);

      expect(bar.preeditEl).toBeTruthy();
      expect(bar.preeditEl.classList.contains("hg-suggestion-preedit")).toBe(true);
      expect(bar.candidatesEl).toBeTruthy();
      expect(bar.candidatesEl.classList.contains("hg-suggestion-candidates")).toBe(true);
      expect(bar.leftArrowEl).toBeTruthy();
      expect(bar.rightArrowEl).toBeTruthy();
    });

    it("hides the bar when no suggestions are possible", () => {
      const bar = createBar();
      const target = createTarget();

      bar.mount(target);

      // No IME, no layoutCandidates → bar hidden
      expect(bar.barElement.style.display).toBe("none");
    });

    it("shows the bar when IME composition is enabled", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.mount(target);

      expect(bar.barElement.style.display).not.toBe("none");
    });

    it("shows the bar when layoutCandidates are present", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);

      expect(bar.barElement.style.display).not.toBe("none");
    });

    it("does not re-mount if already mounted", () => {
      const bar = createBar();
      const target = createTarget();

      bar.mount(target);
      const firstBar = bar.barElement;

      bar.mount(target);
      expect(bar.barElement).toBe(firstBar);
      expect(target.children.length).toBe(1);
    });
  });

  describe("destroy", () => {
    it("removes the bar element from the DOM", () => {
      const bar = createBar();
      const target = createTarget();

      bar.mount(target);
      expect(target.children.length).toBe(1);

      bar.destroy();

      expect(target.children.length).toBe(0);
      expect(bar.barElement).toBeNull();
      expect(bar.candidatesEl).toBeNull();
      expect(bar.preeditEl).toBeNull();
    });

    it("does nothing if not mounted", () => {
      const bar = createBar();
      bar.destroy();
      expect(bar.barElement).toBeNull();
    });
  });

  describe("show", () => {
    it("renders candidates as buttons", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();
      const onSelect = jest.fn();

      bar.show({
        candidates: ["日本", "にほん", "ニホン"],
        targetElement: target,
        onSelect,
      });

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons.length).toBe(3);
      expect(buttons[0].textContent).toBe("日本");
      expect(buttons[1].textContent).toBe("にほん");
      expect(buttons[2].textContent).toBe("ニホン");
    });

    it("marks the active candidate", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本", "にほん"],
        activeIndex: 1,
        targetElement: target,
        onSelect: jest.fn(),
      });

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons[0].classList.contains("hg-suggestion-item-active")).toBe(false);
      expect(buttons[1].classList.contains("hg-suggestion-item-active")).toBe(true);
    });

    it("sets title attribute on candidates for tooltip", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本"],
        targetElement: target,
        onSelect: jest.fn(),
      });

      const btn = target.querySelector(".hg-suggestion-item");
      expect(btn.title).toBe("日本");
    });

    it("calls onSelect when a candidate is clicked", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();
      const onSelect = jest.fn();

      bar.show({
        candidates: ["日本", "にほん"],
        targetElement: target,
        onSelect,
      });

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      buttons[1].click();

      expect(onSelect).toHaveBeenCalledWith("にほん", 1, expect.anything());
    });

    it("renders preedit text when provided", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本"],
        preedit: "nihon",
        targetElement: target,
        onSelect: jest.fn(),
      });

      const preedit = target.querySelector(".hg-suggestion-preedit");
      expect(preedit.textContent).toBe("nihon");
      expect(preedit.style.display).not.toBe("none");
      expect(preedit.title).toBe("nihon");
    });

    it("hides preedit when not provided", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本"],
        targetElement: target,
        onSelect: jest.fn(),
      });

      const preedit = target.querySelector(".hg-suggestion-preedit");
      expect(preedit.style.display).toBe("none");
    });

    it("preedit click commits the reading (index 0)", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();
      const onSelect = jest.fn();

      bar.show({
        candidates: ["日本"],
        preedit: "nihon",
        targetElement: target,
        onSelect,
      });

      const preedit = target.querySelector(".hg-suggestion-preedit");
      preedit.click();

      expect(onSelect).toHaveBeenCalledWith("nihon", 0, expect.anything());
    });

    it("handles empty candidates array", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.show({
        candidates: [],
        targetElement: target,
        onSelect: jest.fn(),
      });

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons.length).toBe(0);
    });

    it("uses touch events when useTouchEvents is true", () => {
      const bar = createBar({
        useTouchEvents: true,
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();
      const onSelect = jest.fn();

      bar.show({
        candidates: ["日本"],
        targetElement: target,
        onSelect,
      });

      const btn = target.querySelector(".hg-suggestion-item");
      expect(btn.ontouchstart).toBeTruthy();
    });
  });

  describe("showExternal", () => {
    it("forces the bar visible and shows candidates", () => {
      const bar = createBar();
      const target = createTarget();
      const onSelect = jest.fn();

      bar.showExternal(["nihon", "日本"], target, onSelect);

      expect(bar.barElement.style.display).not.toBe("none");
      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons.length).toBe(2);
    });

    it("mounts the bar if not already mounted", () => {
      const bar = createBar();
      const target = createTarget();

      expect(bar.barElement).toBeNull();

      bar.showExternal(["test"], target, jest.fn());

      expect(bar.barElement).toBeTruthy();
    });

    it("passes activeIndex to show", () => {
      const bar = createBar();
      const target = createTarget();

      bar.showExternal(["a", "b"], target, jest.fn(), 1);

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons[1].classList.contains("hg-suggestion-item-active")).toBe(true);
    });
  });

  describe("hideExternal", () => {
    it("clears candidates and hides the bar", () => {
      const bar = createBar();
      const target = createTarget();

      bar.showExternal(["test"], target, jest.fn());
      expect(bar.barElement.style.display).not.toBe("none");

      bar.hideExternal();

      expect(bar.barElement.style.display).toBe("none");
      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons.length).toBe(0);
    });

    it("keeps the bar visible when reserveSpace is true", () => {
      const bar = createBar();
      const target = createTarget();

      bar.showExternal(["test"], target, jest.fn());
      bar.hideExternal(true);

      expect(bar.barElement.style.display).not.toBe("none");
    });

    it("does not hide the bar when composition is active", () => {
      const bar = createBar({
        composition: { commit: jest.fn() },
      });
      const target = createTarget();

      bar.showExternal(["test"], target, jest.fn());
      bar.hideExternal();

      // Bar stays visible because composition is attached
      expect(bar.barElement.style.display).not.toBe("none");
    });
  });

  describe("clear", () => {
    it("hides preedit and clears candidates", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本"],
        preedit: "nihon",
        targetElement: target,
        onSelect: jest.fn(),
      });

      bar.clear();

      const preedit = target.querySelector(".hg-suggestion-preedit");
      expect(preedit.style.display).toBe("none");
      const buttons = target.querySelectorAll(".hg-suggestion-item");
      expect(buttons.length).toBe(0);
    });

    it("hides arrows", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);
      bar.leftArrowEl.style.display = "";
      bar.rightArrowEl.style.display = "";

      bar.clear();

      expect(bar.leftArrowEl.style.display).toBe("none");
      expect(bar.rightArrowEl.style.display).toBe("none");
    });

    it("does nothing if not mounted", () => {
      const bar = createBar();
      bar.clear();
      expect(bar.barElement).toBeNull();
    });
  });

  describe("renderComposition", () => {
    it("clears the bar when hasInput is false", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.show({
        candidates: ["日本"],
        preedit: "nihon",
        targetElement: target,
        onSelect: jest.fn(),
      });

      bar.renderComposition({ hasInput: false }, target);

      const preedit = target.querySelector(".hg-suggestion-preedit");
      expect(preedit.style.display).toBe("none");
    });

    it("renders preedit and candidates from state", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.renderComposition(
        {
          hasInput: true,
          visiblePreedit: "nihon",
          choices: [
            { text: "日本", reading: "にほん", hint: "Kanji" },
            { text: "にほん", reading: "", hint: "Hiragana" },
          ],
          active: 0,
        },
        target
      );

      const preedit = target.querySelector(".hg-suggestion-preedit");
      expect(preedit.textContent).toBe("nihon");

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      // Both kept: "日本" doesn't match preedit, "にほん" has Hiragana hint
      expect(buttons.length).toBe(2);
      expect(buttons[0].textContent).toBe("日本");
      expect(buttons[1].textContent).toBe("にほん");
    });

    it("keeps all candidates and hides the preedit when the romaji preedit matches one", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.renderComposition(
        {
          hasInput: true,
          visiblePreedit: "nihon",
          choices: [
            { text: "nihon", reading: "", hint: "" },
            { text: "日本", reading: "にほん", hint: "Kanji" },
          ],
          active: 0,
        },
        target
      );

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      // No candidate is removed; the redundant preedit strip is hidden instead.
      expect(buttons.length).toBe(2);
      expect(buttons[0].textContent).toBe("nihon");
      expect(buttons[1].textContent).toBe("日本");

      const preeditEl = target.querySelector(".hg-suggestion-preedit");
      expect(preeditEl.style.display).toBe("none");
    });

    it("hides the preedit when it matches a suggestion", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.renderComposition(
        {
          hasInput: true,
          visiblePreedit: "にほん",
          choices: [
            { text: "にほん", reading: "", hint: "Hiragana" },
            { text: "日本", reading: "にほん", hint: "Kanji" },
          ],
          active: 0,
        },
        target
      );

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      // All candidates are kept; only the redundant preedit strip is hidden.
      expect(buttons.length).toBe(2);
      expect(buttons[0].textContent).toBe("にほん");
      expect(buttons[1].textContent).toBe("日本");

      const preeditEl = target.querySelector(".hg-suggestion-preedit");
      expect(preeditEl.style.display).toBe("none");
    });

    it("calls composition.commit when a candidate is selected", () => {
      const commitMock = jest.fn();
      const bar = createBar({
        composition: { commit: commitMock },
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.renderComposition(
        {
          hasInput: true,
          visiblePreedit: "nihon",
          choices: [
            { text: "日本", reading: "にほん", hint: "Kanji" },
            { text: "にほん", reading: "", hint: "Hiragana" },
          ],
          active: 0,
        },
        target
      );

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      buttons[0].click();

      expect(commitMock).toHaveBeenCalled();
    });

    it("preserves the active index when the preedit is hidden for a matching candidate", () => {
      const bar = createBar({
        ime: { mode: "composition", engine: { handleKey: jest.fn() } },
      });
      const target = createTarget();

      bar.renderComposition(
        {
          hasInput: true,
          visiblePreedit: "nihon",
          choices: [
            { text: "nihon", reading: "", hint: "" },
            { text: "日本", reading: "にほん", hint: "Kanji" },
          ],
          active: 1,
        },
        target
      );

      const buttons = target.querySelectorAll(".hg-suggestion-item");
      // No candidate is removed, so the active index (1) stays on 日本; only the preedit strip is hidden.
      expect(buttons.length).toBe(2);
      expect(buttons[1].classList.contains("hg-suggestion-item-active")).toBe(true);

      const preeditEl = target.querySelector(".hg-suggestion-preedit");
      expect(preeditEl.style.display).toBe("none");
    });
  });

  describe("scrollCandidates", () => {
    it("scrolls the candidates container", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);
      const scrollByMock = jest.fn();
      bar.candidatesEl.scrollBy = scrollByMock;

      (bar as any).scrollCandidates(1);

      expect(scrollByMock).toHaveBeenCalled();
    });

    it("does nothing if candidates element is null", () => {
      const bar = createBar();
      bar.candidatesEl = null;

      // Should not throw
      (bar as any).scrollCandidates(1);
    });
  });

  describe("updateArrows", () => {
    it("shows left arrow when scrolled right", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);
      Object.defineProperty(bar.candidatesEl, "scrollLeft", { value: 100, writable: true });
      Object.defineProperty(bar.candidatesEl, "scrollWidth", { value: 500, writable: true });
      Object.defineProperty(bar.candidatesEl, "clientWidth", { value: 200, writable: true });

      (bar as any).updateArrows();

      expect(bar.leftArrowEl.style.display).not.toBe("none");
    });

    it("shows right arrow when more content to the right", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);
      Object.defineProperty(bar.candidatesEl, "scrollLeft", { value: 0, writable: true });
      Object.defineProperty(bar.candidatesEl, "scrollWidth", { value: 500, writable: true });
      Object.defineProperty(bar.candidatesEl, "clientWidth", { value: 200, writable: true });

      (bar as any).updateArrows();

      expect(bar.rightArrowEl.style.display).not.toBe("none");
    });

    it("hides both arrows when no scrolling needed", () => {
      const bar = createBar({
        layoutCandidates: { nihon: "日本" },
      });
      const target = createTarget();

      bar.mount(target);
      Object.defineProperty(bar.candidatesEl, "scrollLeft", { value: 0, writable: true });
      Object.defineProperty(bar.candidatesEl, "scrollWidth", { value: 200, writable: true });
      Object.defineProperty(bar.candidatesEl, "clientWidth", { value: 200, writable: true });

      (bar as any).updateArrows();

      expect(bar.leftArrowEl.style.display).toBe("none");
      expect(bar.rightArrowEl.style.display).toBe("none");
    });

    it("does nothing if elements are null", () => {
      const bar = createBar();
      bar.candidatesEl = null;
      bar.leftArrowEl = null;
      bar.rightArrowEl = null;

      // Should not throw
      (bar as any).updateArrows();
    });
  });
});
