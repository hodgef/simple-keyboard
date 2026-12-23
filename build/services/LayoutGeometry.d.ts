import type SimpleKeyboard from "../components/Keyboard";
export declare const isUnassignedKey: (key: string) => boolean;
/** Geometry is owned by the instance, not by application classes or onRender.
 * Only equal-length default/shift rows are paired: missing source keys are never
 * invented. Hidden unassigned keys remain grid items, preserving physical slots.
 */
declare class LayoutGeometry {
    private keyboard;
    private undo;
    private observer;
    private observing;
    private frame;
    constructor(keyboard: SimpleKeyboard);
    private style;
    private attribute;
    private className;
    private restore;
    private refresh;
    apply(): void;
    destroy(): void;
}
export default LayoutGeometry;
