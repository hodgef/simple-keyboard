import Keyboard from "../Keyboard";
import { setDOM, clearDOM } from "../../../utils/TestUtility";

let keyboard;
beforeEach(() => {
  setDOM();
  keyboard = new Keyboard({ layoutCandidates: { a: "first", ab: "longest" } });
});
afterEach(() => {
  keyboard.destroy();
  clearDOM();
});

test.each([null, 0, 2, 4])("preserves the legacy caret fallback at %s", position => {
  keyboard.setCaretPosition(position);
  expect(keyboard.getInputCandidates("abxa")).toEqual(
    position === 2
      ? { candidateKey: "ab", candidateValue: "longest" }
      : { candidateKey: "a", candidateValue: "first" }
  );
});

it("uses the selection end and sees in-place dictionary edits", () => {
  keyboard.setCaretPosition(0, 2);
  expect(keyboard.getInputCandidates("ab tail").candidateKey).toBe("ab");
  keyboard.options.layoutCandidates.ab = "changed";
  expect(keyboard.getInputCandidates("ab tail").candidateValue).toBe("changed");
  delete keyboard.options.layoutCandidates.ab;
  expect(keyboard.getInputCandidates("ab tail")).toEqual({});
});

it("retains invalid/absent dictionary handling", () => {
  keyboard.setOptions({ layoutCandidates: null });
  expect(keyboard.getInputCandidates("a")).toEqual({});
  keyboard.setOptions({ layoutCandidates: "invalid" });
  expect(keyboard.getInputCandidates("a")).toEqual({});
});