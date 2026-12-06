import Keyboard from "../../components/Keyboard";
import { setDOM, clearDOM } from "../../../utils/TestUtility";

/** JIS-style layout with a shift-hint on わ (the oversized-key regression). */
const jisLayout = {
  default: [
    "{zenkaku} ぬ ふ あ う え お や ゆ よ わ ほ へ ー {bksp}",
    "{tab} た て い す か ん な に ら せ ゛ ゜",
    "{lock} ち と し は き く ま の り れ け む {enter}",
    "{shift} つ さ そ ひ こ み も ね る め ろ {shift}",
    "{nonconvert} {space} {convert} {kana}",
  ],
  shift: [
    "{zenkaku} ぬ ふ ぁ ぅ ぇ ぉ ゃ ゅ ょ を ほ へ ー {bksp}",
    "{tab} た て ぃ す か ん な に ら せ ゛ 「",
    "{lock} ち と し は き く ま の り れ け 」 {enter}",
    "{shift} っ さ そ ひ こ み も 、 。 ・ ろ {shift}",
    "{nonconvert} {space} {convert} {kana}",
  ],
};
const jisDisplay = {};
jisLayout.default.slice(0, 4).forEach((row, index) => {
  row.split(" ").forEach((key, column) => {
    if (key.startsWith("{")) return;
    const latin = ["", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "^", "¥"][column] || "";
    const hint = key === "わ" ? '<span class="hg-jis-shift-hint">⇧ を</span>' : "";
    jisDisplay[key] = `<span class="hg-jis-legend"><span class="hg-jis-latin">${latin}</span>${hint}<span class="hg-jis-kana">${key}</span></span>`;
  });
});

beforeEach(() => setDOM());
afterEach(() => clearDOM());

describe("layoutGeometry option", () => {
  it("is disabled by default (legacy geometry preserved)", () => {
    const keyboard = new Keyboard({ layout: jisLayout, display: jisDisplay, mergeDisplay: true });
    try {
      expect(keyboard.options.layoutGeometry).toBe(false);
      expect(keyboard.keyboardDOM.classList.contains("hg-layout-geometry")).toBe(false);
    } finally { keyboard.destroy(); }
  });

  it("applies geometry classes and grid tracks when enabled", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "responsive" },
    });
    try {
      const root = keyboard.keyboardDOM;
      expect(root.classList.contains("hg-layout-geometry")).toBe(true);
      expect(root.classList.contains("hg-layout-geometry-responsive")).toBe(true);
      const rows = root.querySelectorAll(".hg-row");
      expect(rows.length).toBe(5);
      rows.forEach(row => {
        expect(row.style.display).toBe("grid");
        expect(row.style.gridTemplateColumns).toBeTruthy();
      });
      // Font-size variable is set
      expect(root.style.getPropertyValue("--hg-geometry-font")).toMatch(/\d+(\.\d+)?px/);
    } finally { keyboard.destroy(); }
  });

  it("tags JIS legend buttons with hg-jis-key", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "responsive" },
    });
    try {
      const wa = keyboard.getButtonElement("わ");
      expect(wa.classList.contains("hg-jis-key")).toBe(true);
      expect(wa.querySelector(".hg-jis-legend")).not.toBeNull();
      // Non-JIS keys are not tagged
      const space = keyboard.getButtonElement("{space}");
      expect(space.classList.contains("hg-jis-key")).toBe(false);
    } finally { keyboard.destroy(); }
  });

  it("measures わ by primary kana only, not the shift hint (regression)", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "responsive" },
    });
    try {
      const root = keyboard.keyboardDOM;
      const row0 = root.querySelectorAll(".hg-row")[0];
      const tracks = row0.style.gridTemplateColumns.match(/minmax\(0, [\d.]+fr\)|\d+px/g) || [];
      // わ is at column index 10 (0-based) in row 0
      const waTrack = tracks[10];
      const neighborTrack = tracks[9]; // よ
      // Both should be fr-based (responsive mode) and similar magnitude.
      // The old demo bug made わ ~2x its neighbors because it measured
      // textContent including "⇧ を". Core strips the hint.
      expect(waTrack).toMatch(/minmax\(0,\s*[\d.]+fr\)/);
      expect(neighborTrack).toMatch(/minmax\(0,\s*[\d.]+fr\)/);
      const waWeight = parseFloat(waTrack.match(/minmax\(0,\s*([\d.]+)fr\)/)[1]);
      const neighborWeight = parseFloat(neighborTrack.match(/minmax\(0,\s*([\d.]+)fr\)/)[1]);
      // わ should not be more than 1.5x a single-kana neighbor.
      expect(waWeight).toBeLessThan(neighborWeight * 1.5);
    } finally { keyboard.destroy(); }
  });

  it("disables unassigned keys when geometry is active", () => {
    const layout = { default: ["a {unassigned-x} b"] };
    const keyboard = new Keyboard({
      layout, layoutGeometry: { mode: "equal" },
    });
    try {
      const unassigned = keyboard.getButtonElement("{unassigned-x}");
      expect(unassigned.classList.contains("hg-unassigned-key")).toBe(true);
      expect(unassigned.getAttribute("disabled")).toBe("");
      expect(unassigned.getAttribute("aria-disabled")).toBe("true");
      expect(unassigned.getAttribute("tabindex")).toBe("-1");
    } finally { keyboard.destroy(); }
  });

  it("hides unassigned keys when unassignedKeys is hidden", () => {
    const layout = { default: ["a {unassigned-x} b"] };
    const keyboard = new Keyboard({
      layout, layoutGeometry: { mode: "equal", unassignedKeys: "hidden" },
    });
    try {
      const unassigned = keyboard.getButtonElement("{unassigned-x}");
      expect(unassigned.style.visibility).toBe("hidden");
      expect(unassigned.getAttribute("aria-hidden")).toBe("true");
    } finally { keyboard.destroy(); }
  });

  it("ignores unassigned key clicks when geometry is active", () => {
    const layout = { default: ["a {unassigned-x} b"] };
    const onKeyPress = jest.fn();
    const keyboard = new Keyboard({
      layout, layoutGeometry: { mode: "equal" }, onKeyPress,
    });
    try {
      keyboard.handleButtonClicked("{unassigned-x}");
      expect(onKeyPress).not.toHaveBeenCalled();
      expect(keyboard.getInput()).toBe("");
    } finally { keyboard.destroy(); }
  });

  it("cleans up geometry state on destroy", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "responsive" },
    });
    keyboard.destroy();
    // After destroy, the root should no longer carry geometry classes
    // (destroy calls layoutGeometry.destroy which restores styles).
    expect(keyboard.keyboardDOM.classList.contains("hg-layout-geometry")).toBe(false);
  });

  it("re-applies geometry on setOptions re-render", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "responsive" },
    });
    try {
      expect(keyboard.keyboardDOM.classList.contains("hg-layout-geometry")).toBe(true);
      // Switch to shift layer
      keyboard.setOptions({ layoutName: "shift" });
      expect(keyboard.keyboardDOM.classList.contains("hg-layout-geometry")).toBe(true);
      // Switch back
      keyboard.setOptions({ layoutName: "default" });
      expect(keyboard.keyboardDOM.classList.contains("hg-layout-geometry")).toBe(true);
    } finally { keyboard.destroy(); }
  });

  it("supports desktop mode with fixed modifier widths", () => {
    const keyboard = new Keyboard({
      layout: jisLayout, display: jisDisplay, mergeDisplay: true,
      layoutGeometry: { mode: "desktop" },
    });
    try {
      const root = keyboard.keyboardDOM;
      expect(root.classList.contains("hg-layout-geometry-desktop")).toBe(true);
      const row0 = root.querySelectorAll(".hg-row")[0];
      const tracks = row0.style.gridTemplateColumns.match(/minmax\(0, [\d.]+fr\)|\d+px/g) || [];
      // Modifier keys ({zenkaku}, {bksp}) should have px-based tracks
      expect(tracks[0]).toMatch(/\d+px/);
      expect(tracks[tracks.length - 1]).toMatch(/\d+px/);
      // Kana keys should be 1fr
      expect(tracks[1]).toMatch(/minmax\(0,\s*1fr\)/);
    } finally { keyboard.destroy(); }
  });
});
