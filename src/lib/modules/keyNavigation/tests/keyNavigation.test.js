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
});
