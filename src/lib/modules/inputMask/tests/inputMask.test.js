/**
 * Basic smoke tests for the inputMask module.
 */
import { setDOM, clearDOM } from "../../../../utils/TestUtility";
import SimpleKeyboardInputMask from "../index.js";

beforeEach(() => {
  setDOM();
});

afterEach(() => {
  clearDOM();
});

describe("InputMask module", () => {
  it("exports a class", () => {
    expect(SimpleKeyboardInputMask).toBeTruthy();
    expect(typeof SimpleKeyboardInputMask).toBe("function");
  });

  it("creates an instance with init method", () => {
    const module = new SimpleKeyboardInputMask();
    expect(typeof module.init).toBe("function");
  });
});
