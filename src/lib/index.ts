import "./polyfills";
import SimpleKeyboard from "./components/Keyboard";
export * from "./interfaces";
export { keyboardIcons, keyboardIconDisplay, keyboardIconButtonAttributes } from "./services/KeyboardIcons";
export { loadModule, registerModule, availableModules } from "./modules/loadModule";
export { SimpleKeyboard };
export default SimpleKeyboard;
