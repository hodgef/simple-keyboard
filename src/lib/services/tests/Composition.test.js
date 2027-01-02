import Composition, {
  getJapaneseReading,
  getConversionChoices,
  getJapaneseConversions,
  indexJapaneseReadings,
  reconcileJapaneseEdit,
} from "../Composition";

// A minimal in-memory CompositionTarget for commit/cancel/undo tests.
const makeTarget = (initial = "") => {
  let text = initial;
  let start = text.length;
  let end = text.length;
  return {
    getText: () => text,
    getSelection: () => ({ start, end }),
    insert: (t) => { text = text.slice(0, start) + t + text.slice(end); start = start + t.length; end = start; },
    setInput: (t) => { text = t; start = t.length; end = t.length; },
    setSelection: (s, e) => { start = s == null ? text.length : s; end = e == null ? text.length : e; },
    getInputName: () => "default",
    _text: () => text,
  };
};

describe("getJapaneseReading (romaji→kana)", () => {
  test("basic romaji", () => {
    expect(getJapaneseReading("konnichiwa")).toBe("こんにちわ");
  });
  test("particle handling in multiword phrases (spaces preserved in the reading)", () => {
    expect(getJapaneseReading("nihongo wo benkyou shiteimasu")).toBe("にほんご を べんきょう しています");
  });
  test("isolated wa stays わ (no particle rewrite)", () => {
    expect(getJapaneseReading("wa")).toBe("わ");
  });
  test("trailing n is provisional until finalized", () => {
    expect(getJapaneseReading("n")).toBe("n");
    expect(getJapaneseReading("n", true)).toBe("ん");
    expect(getJapaneseReading("nn", true)).toBe("ん");
  });
  test("dakuon", () => {
    expect(getJapaneseReading("ga")).toBe("が");
  });
});

describe("reconcileJapaneseEdit", () => {
  test("appended kana extends the romaji source (mixed source)", () => {
    expect(reconcileJapaneseEdit("konnichi", "こんにちわ")).toBe("konnichiわ");
  });
  test("mid-string replacement falls back to the visible text", () => {
    expect(reconcileJapaneseEdit("konnichiwa", "x")).toBe("x");
  });
});

describe("candidate generation", () => {
  test("fallback includes reading, teaching examples, and katakana", () => {
    const choices = getConversionChoices("nihongo");
    expect(choices[0].text).toBe("にほんご");
    expect(choices.some(c => c.text === "日本語")).toBe(true);
    expect(choices.some(c => c.hint === "Katakana")).toBe(true);
  });
  test("dictionary lookup returns the word", () => {
    const dict = indexJapaneseReadings([["にほんご", "日本語", 10, "Japanese language", ["n"]]]);
    const conversions = getJapaneseConversions(dict, "にほんご");
    expect(conversions.some(c => c.text === "日本語")).toBe(true);
  });
  test("inflected verb surfaces (v5b masu-form)", () => {
    const dict = indexJapaneseReadings([["あそぶ", "遊ぶ", 10, "to play", ["v5b"]]]);
    const conversions = getJapaneseConversions(dict, "あそびます");
    expect(conversions.some(c => c.text === "遊びます")).toBe(true);
  });
});

describe("Composition state machine", () => {
  test("handleKey inserts romaji into the preedit", () => {
    const c = new Composition();
    expect(c.handleKey("k")).toEqual({ handled: true, action: "inserted" });
    expect(c.getPreedit()).toBe("k");
  });

  test("backspace with no preedit is a no-op for the host", () => {
    const c = new Composition();
    expect(c.handleKey("{bksp}")).toEqual({ handled: false });
  });

  test("enter with no preedit is a no-op for the host", () => {
    const c = new Composition();
    expect(c.handleKey("{enter}")).toEqual({ handled: false });
  });

  test("space cycles candidates when the reading is kana", () => {
    const c = new Composition();
    "nihongo".split("").forEach(k => c.handleKey(k));
    expect(c.handleKey("{space}")).toEqual({ handled: true, action: "inserted" });
  });

  test("commit inserts the active choice and clears the preedit", () => {
    const target = makeTarget("");
    const committed = [];
    const c = new Composition({ target, liveKanji: false, onCommit: (text) => committed.push(text) });
    "nihongo".split("").forEach(k => c.handleKey(k));
    expect(c.handleKey("{enter}")).toEqual({ handled: true, action: "committed" });
    expect(target._text()).toBe("にほんご");
    expect(committed).toEqual(["にほんご"]);
    expect(c.isActive()).toBe(false);
  });

  test("liveKanji auto-selects a kanji candidate", () => {
    const target = makeTarget("");
    const c = new Composition({ target, liveKanji: true });
    "nihongo".split("").forEach(k => c.handleKey(k));
    expect(c.isConverted()).toBe(true);
    c.commit();
    expect(target._text()).toBe("日本語");
  });

  test("single-syllable input keeps the reading selected (no kanji autoselect)", () => {
    const target = makeTarget("");
    const c = new Composition({ target, liveKanji: true });
    "ka".split("").forEach(k => c.handleKey(k));
    // Reading か is choices[0]; a single syllable stays selected instead of jumping to the first kanji 可, so what you typed is highlighted.
    expect(c.getState().active).toBe(0);
    expect(c.isConverted()).toBe(false);
    c.commit();
    expect(target._text()).toBe("か");
  });

  test("multi-syllable input still auto-selects a kanji candidate", () => {
    const target = makeTarget("");
    const c = new Composition({ target, liveKanji: true });
    "nihongo".split("").forEach(k => c.handleKey(k));
    // Multi-syllable words keep the liveKanji autoselect so Enter commits a kanji by default.
    expect(c.isConverted()).toBe(true);
    expect(c.getState().active).toBeGreaterThan(0);
  });

  test("cancel clears the preedit without touching the input", () => {
    const target = makeTarget("hello");
    const c = new Composition({ target });
    "nihongo".split("").forEach(k => c.handleKey(k));
    c.cancel();
    expect(c.isActive()).toBe(false);
    expect(target._text()).toBe("hello");
  });

  test("undo restores the pre-commit input", () => {
    const target = makeTarget("hello");
    const c = new Composition({ target, liveKanji: false });
    "nihongo".split("").forEach(k => c.handleKey(k));
    c.commit();
    expect(target._text()).toBe("helloにほんご");
    expect(c.undo()).toBe(true);
    expect(target._text()).toBe("hello");
    expect(c.undo()).toBe(false);
  });

  test("mode switching changes the preedit and candidates", () => {
    const c = new Composition();
    "konnichiwa".split("").forEach(k => c.handleKey(k));
    expect(c.getPreedit()).toBe("こんにちわ");
    c.nextMode();
    expect(c.getMode()).toBe("romaji");
    expect(c.getPreedit()).toBe("konnichiwa");
    c.nextMode();
    expect(c.getMode()).toBe("hiragana");
    expect(c.getPreedit()).toBe("こんにちわ");
  });

  test("onChange fires on state changes", () => {
    let calls = 0;
    const c = new Composition({ onChange: () => { calls += 1; } });
    c.handleKey("a");
    c.handleKey("i");
    c.cancel();
    expect(calls).toBeGreaterThanOrEqual(3);
  });
});
