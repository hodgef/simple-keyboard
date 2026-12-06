import Keyboard from "../../components/Keyboard";
import { keyboardIcons, keyboardIconDisplay, keyboardIconButtonAttributes } from "../KeyboardIcons";
import { setDOM, clearDOM } from "../../../utils/TestUtility";

beforeEach(()=>setDOM());
afterEach(()=>clearDOM());

it("provides original decorative SVGs without scripts or external resources",()=>{
  Object.values(keyboardIcons).forEach(markup=>{
    const element=document.createElement("div");element.innerHTML=markup;
    const svg=element.querySelector("svg");
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("stroke-width")).toBe("1.8");
    expect(element.querySelectorAll("script, image, foreignObject, use").length).toBe(0);
    expect(markup).not.toMatch(/on\w+=|href=/i);
  });
});
it("uses existing display and attribute hooks without changing key identity",()=>{
  const onPress=jest.fn();
  const keyboard=new Keyboard({layout:{default:["a {space} {enter} {bksp}"]},display:keyboardIconDisplay,mergeDisplay:true,buttonAttributes:keyboardIconButtonAttributes,onKeyPress:onPress,newLineOnEnter:true,useButtonTag:true});
  try {
    ["{space}","{enter}","{bksp}"].forEach(key=>{
      const button=keyboard.getButtonElement(key);
      expect(button.querySelector("svg")).not.toBeNull();
      expect(button.getAttribute("aria-label")).toBeTruthy();
      expect(button.getAttribute("data-skbtn")).toBe(key);
    });
    keyboard.getButtonElement("a").click();keyboard.getButtonElement("{space}").click();keyboard.getButtonElement("{enter}").click();
    expect(keyboard.getInput()).toBe("a \n");
    expect(onPress.mock.calls.map(call=>call[0])).toEqual(["a","{space}","{enter}"]);
  } finally {keyboard.destroy();}
});
it("does not require icons or change existing default text",()=>{
  const keyboard=new Keyboard();
  try {expect(keyboard.getButtonElement("{enter}").querySelector("svg")).toBeNull();} finally {keyboard.destroy();}
});
it("centers the backspace X in its rectangular body",()=>{
  expect(keyboardIcons.backspace).toContain('M9 5h12v14H9L3 12z');
  expect(keyboardIcons.backspace).toContain('m12 9 6 6m0-6-6 6');
  // Body x=9..21 and X x=12..18 both have center x=15; y=12.
  expect((9+21)/2).toBe((12+18)/2);
});