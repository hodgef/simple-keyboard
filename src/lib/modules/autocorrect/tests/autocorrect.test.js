/**
 * Basic smoke tests for the autocorrect module.
 */
import { setDOM, clearDOM } from "../../../../utils/TestUtility";
import SimpleKeyboardAutocorrect from "../index.js";

beforeEach(() => {
  setDOM();
});

afterEach(() => {
  clearDOM();
});

describe("Autocorrect module", () => {
  it("exports a class", () => {
    expect(SimpleKeyboardAutocorrect).toBeTruthy();
    expect(typeof SimpleKeyboardAutocorrect).toBe("function");
  });

  it("creates an instance with init method", () => {
    const module = new SimpleKeyboardAutocorrect();
    expect(typeof module.init).toBe("function");
  });
});
