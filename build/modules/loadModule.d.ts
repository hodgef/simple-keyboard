/**
 * Lazy module loader for simple-keyboard extensions.
 *
 * Each module is a separate webpack chunk, loaded only when requested via
 * dynamic import(). This keeps the core bundle lean — users who don't use
 * a given module never download it.
 *
 * Usage:
 *   import { loadModule } from "simple-keyboard";
 *   const Swipe = await loadModule("swipe");
 *   new Swipe().init(keyboard);
 *
 * Or, for a one-liner:
 *   import { registerModule } from "simple-keyboard";
 *   await registerModule(keyboard, "swipe");
 */
/** Names of all available modules. */
export declare const availableModules: string[];
/**
 * Dynamically load a module by name.
 * @param name - One of: "swipe", "inputMask", "keyNavigation", "autocorrect"
 * @returns The module's default export (a class with an `init(keyboard)` method)
 */
export declare function loadModule(name: string): Promise<any>;
/**
 * Convenience: load a module and register it on a keyboard instance.
 * @param keyboard - A SimpleKeyboard instance
 * @param name - Module name
 */
export declare function registerModule(keyboard: any, name: string): Promise<void>;
