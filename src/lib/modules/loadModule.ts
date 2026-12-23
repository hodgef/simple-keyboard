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

const moduleLoaders: Record<string, () => Promise<any>> = {
  swipe: () => import(/* webpackChunkName: "module-swipe" */ "./swipe"),
  inputMask: () =>
    import(/* webpackChunkName: "module-inputMask" */ "./inputMask"),
  keyNavigation: () =>
    import(/* webpackChunkName: "module-keyNavigation" */ "./keyNavigation"),
  autocorrect: () =>
    import(/* webpackChunkName: "module-autocorrect" */ "./autocorrect"),
  };

/** Names of all available modules. */
export const availableModules: string[] = Object.keys(moduleLoaders);

/**
 * Dynamically load a module by name.
 * @param name - One of: "swipe", "inputMask", "keyNavigation", "autocorrect"
 * @returns The module's default export (a class with an `init(keyboard)` method)
 */
export async function loadModule(name: string): Promise<any> {
  const loader = moduleLoaders[name];
  if (!loader) {
    throw new Error(
      `Unknown module: "${name}". Available modules: ${availableModules.join(
        ", "
      )}`
    );
  }
  const mod = await loader();
  return mod.default;
}

/**
 * Convenience: load a module and register it on a keyboard instance.
 * @param keyboard - A SimpleKeyboard instance
 * @param name - Module name
 */
export async function registerModule(keyboard: any, name: string): Promise<void> {
  const ModuleClass = await loadModule(name);
  const instance = new ModuleClass();
  instance.init(keyboard);
}
