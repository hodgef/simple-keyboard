import type SimpleKeyboard from "../components/Keyboard";
import { getDefaultLayout } from "./KeyboardLayout";

export const isUnassignedKey = (key: string): boolean =>
  key === "{//}" || /^\{(?:as-)?unassigned-[^}]+\}$/.test(key);

const isCommand = (key: string): boolean => /^\{[^}]+\}$/.test(key) && !isUnassignedKey(key);
const modifierWidths: { [key: string]: number } = {
  "{tab}": 45, "{lock}": 55, "{capslock}": 55, "{enter}": 61,
  "{shift}": 67, "{shiftleft}": 67, "{shiftright}": 67,
  "{bksp}": 71, "{backspace}": 71, "{numpadenter}": 42,
};
const finite = (value: number | undefined, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : fallback;

/** Geometry is owned by the instance, not by application classes or onRender.
 * Only equal-length default/shift rows are paired: missing source keys are never
 * invented. Hidden unassigned keys remain grid items, preserving physical slots.
 */
class LayoutGeometry {
  private undo: Array<() => void> = [];
  private observer: ResizeObserver | null = null;
  private observing = false;
  private frame: number | null = null;

  constructor(private keyboard: SimpleKeyboard) {}

  private style(element: HTMLElement, property: string, value: string): void {
    const original = element.style.getPropertyValue(property);
    const priority = element.style.getPropertyPriority(property);
    element.style.setProperty(property, value);
    const applied = element.style.getPropertyValue(property);
    this.undo.push(() => {
      if (element.style.getPropertyValue(property) === applied) {
        if (original) element.style.setProperty(property, original, priority);
        else element.style.removeProperty(property);
      }
    });
  }

  private attribute(element: HTMLElement, name: string, value: string): void {
    const original = element.getAttribute(name);
    element.setAttribute(name, value);
    this.undo.push(() => {
      if (element.getAttribute(name) !== value) return;
      if (original === null) element.removeAttribute(name);
      else element.setAttribute(name, original);
    });
  }

  private className(element: HTMLElement, name: string): void {
    if (element.classList.contains(name)) return;
    element.classList.add(name);
    this.undo.push(() => element.classList.remove(name));
  }

  private restore(): void {
    this.undo.reverse().forEach(undo => undo());
    this.undo = [];
  }

  private refresh = (): void => {
    if (this.frame !== null) window.cancelAnimationFrame(this.frame);
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      if (this.keyboard.keyboardDOM.isConnected) this.apply();
    });
  };

  apply(): void {
    this.restore();
    const options = this.keyboard.options.layoutGeometry;
    if (!options) { this.destroy(); return; }
    const root = this.keyboard.keyboardDOM;
    const computed = getComputedStyle(root);
    const number = (value: string): number => parseFloat(value) || 0;
    const containerWidth = root.parentElement?.clientWidth || root.clientWidth || 1;
    const available = Math.max(1, Math.min(root.clientWidth || containerWidth, containerWidth)
      - number(computed.paddingLeft) - number(computed.paddingRight)
      - number(computed.borderLeftWidth) - number(computed.borderRightWidth));
    const minimum = Math.max(1, finite(options.minFontSize, 10));
    const maximum = Math.max(minimum, finite(options.maxFontSize, 17));
    let fontSize = maximum;
    const layout = this.keyboard.options.layout || getDefaultLayout();
    const current = this.keyboard.options.layoutName || "default";
    const names = current === "default" || current === "shift"
      ? ["default", "shift"].filter(name => !!layout[name]) : [current];
    const source = (name: string, index: number): string[] =>
      (layout[name]?.[index] || "").split(" ")
        .filter(key => !this.keyboard.options.excludeFromLayout?.[name]?.includes(key))
        .map(key => this.keyboard.options.disableRowButtonContainers ? key : key.replace(/[\[\]]/g, ""));
    const rows = Array.from(root.querySelectorAll<HTMLElement>(".hg-row"));
    const rowKeys = rows.map((row, index) => {
      const actual = Array.from(row.querySelectorAll<HTMLElement>(".hg-button"))
        .map(button => button.getAttribute("data-skbtn") || "");
      const alternatives = names.map(name => source(name, index));
      return actual.map((key, column) => alternatives.every(keys => keys.length === actual.length)
        ? alternatives.map(keys => keys[column]) : [key]);
    });
    // Cache parsed labels within a pass; measure PRIMARY JIS kana only. Latin
    // and Shift hints are annotations, never intrinsic character-track content.
    const labels = new Map<string, { text: string; icon: boolean }>();
    const label = (key: string): { text: string; icon: boolean } => {
      const cached = labels.get(key);
      if (cached) return cached;
      const span = document.createElement("span");
      span.innerHTML = this.keyboard.utilities.getButtonDisplayName(key,
        this.keyboard.options.display, this.keyboard.options.mergeDisplay);
      const primary = span.querySelector(".hg-jis-kana");
      span.querySelectorAll(".hg-jis-latin, .hg-jis-shift-hint").forEach(node => node.remove());
      const result = { text: isUnassignedKey(key) ? "—" : (primary?.textContent ?? span.textContent) || key,
        icon: !!span.querySelector("svg") };
      labels.set(key, result);
      return result;
    };
    const context = document.createElement("canvas").getContext("2d");
    const firstButton = root.querySelector<HTMLElement>(".hg-button");
    const font = firstButton ? getComputedStyle(firstButton) : computed;
    const measure = (key: string): number => {
      const legend = label(key);
      if (context) context.font = `${font.fontWeight || "400"} ${fontSize}px ${font.fontFamily || computed.fontFamily}`;
      return legend.icon ? fontSize + 4 : context?.measureText(legend.text).width
        ?? Array.from(legend.text).length * fontSize * .65;
    };
    const weight = (keys: string[]): number => Math.max(...keys.map(key => {
      if (key === "{space}") return fontSize * 10;
      return Math.max(fontSize + 8, measure(key) + 8,
        isCommand(key) ? (modifierWidths[key] || 35) * fontSize / maximum : 0);
    }));
    const gaps = rowKeys.map(keys => Math.min(finite(options.gap, 6), available / Math.max(1, keys.length - 1)));
    if (options.mode === "responsive") {
      const required = (): number => Math.max(0, ...rowKeys.map((keys, index) =>
        keys.reduce((sum, alternatives) => sum + weight(alternatives), 0) + Math.max(0, keys.length - 1) * gaps[index]));
      while (fontSize > minimum && required() > available) fontSize = Math.max(minimum, fontSize - .5);
    }
    this.className(root, "hg-layout-geometry");
    this.className(root, `hg-layout-geometry-${options.mode}`);
    this.style(root, "min-width", "0");
    this.style(root, "width", "100%");
    this.style(root, "max-width", "100%");
    this.style(root, "box-sizing", "border-box");
    this.style(root, "--hg-geometry-font", `${fontSize}px`);
    rows.forEach((row, index) => {
      const buttons = Array.from(row.querySelectorAll<HTMLElement>(".hg-button"));
      const keys = rowKeys[index];
      const allCommands = keys.every(slot => slot.every(isCommand)) && !keys.some(slot => slot.includes("{space}"));
      const tracks = keys.map(slot => {
        if (options.mode === "equal") return "minmax(0, 1fr)";
        if (options.mode === "responsive") return `minmax(0, ${weight(slot)}fr)`;
        if (slot.includes("{space}")) return "minmax(0, 7fr)";
        if (allCommands || !slot.some(isCommand)) return "minmax(0, 1fr)";
        return `${Math.ceil(Math.max(...slot.map(key => Math.max(modifierWidths[key] || 35, measure(key) + 16))))}px`;
      });
      this.style(row, "display", "grid");
      this.style(row, "grid-template-columns", tracks.join(" "));
      this.style(row, "column-gap", `${gaps[index]}px`);
      this.style(row, "min-width", "0");
      // Core's optional grouped buttons still occupy individual physical slots.
      row.querySelectorAll<HTMLElement>(".hg-button-container").forEach(container => {
        this.style(container, "display", "contents");
        this.style(container, "margin-right", "0");
      });
      buttons.forEach(button => {
        this.style(button, "width", "auto");
        this.style(button, "min-width", "0");
        this.style(button, "max-width", "none");
        this.style(button, "margin-right", "0");
        this.style(button, "padding-left", "2px");
        this.style(button, "padding-right", "2px");
        this.style(button, "justify-self", "stretch");
        this.style(button, "font-size", `${fontSize}px`);
        if (button.querySelector(".hg-jis-legend")) this.className(button, "hg-jis-key");
        if (!isUnassignedKey(button.getAttribute("data-skbtn") || "")) return;
        this.className(button, "hg-unassigned-key");
        this.attribute(button, "disabled", "");
        this.attribute(button, "aria-disabled", "true");
        this.attribute(button, "aria-label", "Unassigned key position");
        this.attribute(button, "tabindex", "-1");
        this.style(button, "pointer-events", "none");
        const span = button.querySelector("span");
        if (span) {
          const original = span.innerHTML;
          span.textContent = "—";
          this.undo.push(() => { if (span.textContent === "—") span.innerHTML = original; });
        }
        if (options.unassignedKeys === "hidden") {
          this.style(button, "visibility", "hidden");
          this.attribute(button, "aria-hidden", "true");
        }
      });
    });
    if (options.observeResize !== false && !this.observing) {
      this.observing = true;
      if (typeof ResizeObserver !== "undefined" && root.parentElement) {
        this.observer = new ResizeObserver(this.refresh);
        this.observer.observe(root.parentElement);
      }
      window.addEventListener("resize", this.refresh);
      document.fonts?.addEventListener("loadingdone", this.refresh);
    }
  }

  destroy(): void {
    if (this.frame !== null) window.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.observer?.disconnect();
    this.observer = null;
    if (this.observing) {
      window.removeEventListener("resize", this.refresh);
      document.fonts?.removeEventListener("loadingdone", this.refresh);
    }
    this.observing = false;
    this.restore();
  }
}

export default LayoutGeometry;