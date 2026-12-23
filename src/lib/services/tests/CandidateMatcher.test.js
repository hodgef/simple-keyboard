import CandidateMatcher from "../CandidateMatcher";

// Frozen pre-refresh implementation: differential oracle for legacy semantics.
const legacyMatch = (input, candidates, caseSensitive = false) => {
  const keys = Object.keys(candidates).filter(key => {
    const expression = new RegExp(
      `${key.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`,
      caseSensitive ? "g" : "gi"
    );
    return [...input.matchAll(expression)].length > 0;
  });
  keys.sort((a, b) => b.length - a.length);
  return keys.length
    ? { candidateKey: keys[0], candidateValue: candidates[keys[0]] }
    : {};
};

test.each([
  ["prefixaa", { a: "short", aa: "long" }],
  ["a", { A: "first", a: "second" }],
  ["a", { A: "first", a: "second" }, true],
  ["x.*", { ".*": "literal", "*": "short" }],
  ["x[](){}^$|?+\\", { "[](){}^$|?+\\": "literal" }],
  ["", { "": "empty", a: "other" }],
  ["nomatch", {}],
  ["nomatch", { z: "other" }],
  ["line\na", { a: "last" }],
  ["a\n", { a: "before newline" }],
  ["a\r\n", { a: "before CRLF" }],
  ["Σ", { "σ": "sigma", "ς": "final sigma" }],
  ["K", { k: "kelvin" }],
  ["ſ", { s: "long s" }],
  ["İ", { i: "dotted" }],
  ["😀", { "😀": "emoji" }],
  ["か\u3099", { "か": "base", "か\u3099": "voiced" }],
  ["각", { "가": "가", "각": "각" }],
].map(([input, candidates, sensitive = false]) => [input, candidates, sensitive]))("preserves legacy result for %s", (input, candidates, sensitive) => {
  const matcher = new CandidateMatcher();
  for (let repetition = 0; repetition < 3; repetition++) {
    expect(matcher.match(input, candidates, sensitive)).toEqual(
      legacyMatch(input, candidates, sensitive)
    );
  }
});

it("observes direct mutations, replacements, and case-mode changes", () => {
  const matcher = new CandidateMatcher();
  const candidates = { a: "old" };
  expect(matcher.match("aa", candidates).candidateValue).toBe("old");
  candidates.aa = "longer";
  expect(matcher.match("aa", candidates).candidateValue).toBe("longer");
  candidates.aa = "updated";
  expect(matcher.match("aa", candidates).candidateValue).toBe("updated");
  delete candidates.aa;
  expect(matcher.match("aa", candidates).candidateValue).toBe("old");
  expect(matcher.match("A", candidates, true)).toEqual({});
  expect(matcher.match("A", candidates, false).candidateValue).toBe("old");
  expect(matcher.match("a", { a: "replacement" }).candidateValue).toBe("replacement");
  matcher.clear();
  expect(matcher.match("a", candidates).candidateValue).toBe("old");
});

it("supports prototype-like keys without cache collisions", () => {
  const candidates = Object.create(null);
  candidates.__proto__ = "prototype";
  candidates.constructor = "constructor";
  const matcher = new CandidateMatcher();
  Object.keys(candidates).forEach(key => {
    expect(matcher.match(key, candidates)).toEqual(legacyMatch(key, candidates));
  });
});

it("bounds cached expressions while preserving matching after eviction", () => {
  const candidates = {};
  for (let index = 0; index < 16400; index++) candidates[`key${index}`] = `${index}`;
  const matcher = new CandidateMatcher();
  expect(matcher.match("missing", candidates)).toEqual({});
  expect(matcher.match("key0", candidates).candidateValue).toBe("0");
  expect(matcher.match("key16399", candidates).candidateValue).toBe("16399");
});

it("matches the legacy algorithm for seeded Unicode and literal suffix cases", () => {
  let seed = 1234567;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed;
  };
  const alphabet = ["a", "A", "b", ".", "*", "\\", "\n", "Σ", "ς", "か", "\u3099", "😀"];
  const word = () => Array.from({ length: random() % 6 }, () => alphabet[random() % alphabet.length]).join("");
  const matcher = new CandidateMatcher();
  for (let iteration = 0; iteration < 300; iteration++) {
    const candidates = Object.create(null);
    for (let index = 0; index < 20; index++) candidates[word()] = `value${index}`;
    const keys = Object.keys(candidates);
    const input = word() + keys[random() % keys.length];
    [true, false].forEach(sensitive => {
      expect(matcher.match(input, candidates, sensitive)).toEqual(legacyMatch(input, candidates, sensitive));
    });
  }
});