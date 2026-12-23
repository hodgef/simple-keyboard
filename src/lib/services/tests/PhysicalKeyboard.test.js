import Keyboard from '../../components/Keyboard';
import { setDOM } from '../../../utils/TestUtility';

it('PhysicalKeyboard keydown will be handled with physicalKeyboardHighlight', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keydown will be handled without physicalKeyboardHighlight', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: false
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keydown will not style non-existent buttons', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "WRONG",
    key: "WRONG",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keyup will be handled with physicalKeyboardHighlight', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true
  });

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keyup will be handle special buttons', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true
  });

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "Shift",
    key: "Shift",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keyup will not style non-existent buttons', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    debug: true
  });

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "WRONG",
    key: "WRONG",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard will work with F1-F12 keys', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    debug: true
  });

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "F12",
    key: "F12",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard will work with physicalKeyboardHighlightPress', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPress: true,
    debug: true
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard will work with physicalKeyboardHighlightPress (touch)', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPress: true,
    useTouchEvents: true,
    debug: true
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard with physicalKeyboardHighlightPress can trigger noop', () => {
  setDOM();

  const keyboard = new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPress: true,
    useTouchEvents: true,
    debug: true
  });

  keyboard.getButtonElement('f').onmousedown = null;
  keyboard.getButtonElement('f').onpointerdown = null;
  keyboard.getButtonElement('f').ontouchstart = null;

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));

  keyboard.getButtonElement('f').onmouseup = null;
  keyboard.getButtonElement('f').onpointerup = null;
  keyboard.getButtonElement('f').ontouchend = null;

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: {
      tagName: "input"
    }
  }));
});

it('PhysicalKeyboard keyCodeToKey will work', () => {
  setDOM();

  const keyboard = new Keyboard({
    physicalKeyboardHighlight: true
  });

  expect(keyboard.physicalKeyboard.keyCodeToKey(186)).toBe(";");

  const methodTest = jest.spyOn(keyboard.physicalKeyboard, "keyCodeToKey");

  document.dispatchEvent(new KeyboardEvent('keyup', {
    keyCode: 186,
    target: {
      tagName: "input"
    }
  }));

  expect(methodTest).toHaveBeenCalledWith(186);
});
// Additional PhysicalKeyboard tests for uncovered branches

it('PhysicalKeyboard preventDefault with modifier keys', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPreventDefault: true,
  });

  const event = new KeyboardEvent('keydown', {
    code: "ShiftLeft",
    key: "Shift",
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(event);
});

it('PhysicalKeyboard press with pointer events', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPress: true,
    physicalKeyboardHighlightPressUsePointerEvents: true,
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: { tagName: "input" }
  }));

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: { tagName: "input" }
  }));
});

it('PhysicalKeyboard press with click', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    physicalKeyboardHighlightPress: true,
    physicalKeyboardHighlightPressUseClick: true,
  });

  document.dispatchEvent(new KeyboardEvent('keydown', {
    code: "KeyF",
    key: "f",
    target: { tagName: "input" }
  }));

  document.dispatchEvent(new KeyboardEvent('keyup', {
    code: "KeyF",
    key: "f",
    target: { tagName: "input" }
  }));
});

it('PhysicalKeyboard handles function keys', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    debug: true,
  });

  // Test various function keys
  ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"].forEach(fKey => {
    document.dispatchEvent(new KeyboardEvent('keydown', {
      code: fKey,
      key: fKey,
      target: { tagName: "input" }
    }));
    document.dispatchEvent(new KeyboardEvent('keyup', {
      code: fKey,
      key: fKey,
      target: { tagName: "input" }
    }));
  });
});

it('PhysicalKeyboard handles special keys', () => {
  setDOM();

  new Keyboard({
    physicalKeyboardHighlight: true,
    debug: true,
  });

  // Test special keys
  const specialKeys = [
    { code: "Space", key: " " },
    { code: "Enter", key: "Enter" },
    { code: "Backspace", key: "Backspace" },
    { code: "Tab", key: "Tab" },
    { code: "Escape", key: "Escape" },
    { code: "ArrowUp", key: "ArrowUp" },
    { code: "ArrowDown", key: "ArrowDown" },
    { code: "ArrowLeft", key: "ArrowLeft" },
    { code: "ArrowRight", key: "ArrowRight" },
  ];

  specialKeys.forEach(({ code, key }) => {
    document.dispatchEvent(new KeyboardEvent('keydown', {
      code,
      key,
      target: { tagName: "input" }
    }));
    document.dispatchEvent(new KeyboardEvent('keyup', {
      code,
      key,
      target: { tagName: "input" }
    }));
  });
});

it('PhysicalKeyboard keyCodeToKey handles various codes', () => {
  setDOM();

  const keyboard = new Keyboard({
    physicalKeyboardHighlight: true
  });

  // Test various key codes
  const testCases = [
    [65, "A"],
    [66, "B"],
    [49, "1"],
    [50, "2"],
    [186, ";"],
    [222, "\'"],
    [219, "["],
    [221, "]"],
    [220, "\\"],
    [188, ","],
    [190, "."],
    [191, "/"],
    [189, "-"],
    [187, "="],
  ];

  testCases.forEach(([code, expected]) => {
    expect(keyboard.physicalKeyboard.keyCodeToKey(code)).toBe(expected);
  });
});
