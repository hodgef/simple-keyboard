/**
 * Literal suffix matching with the same RegExp case rules as the legacy matcher.
 * Cache expressions, not candidate keys/values: callers may mutate dictionaries
 * directly between key presses. Non-global expressions have no lastIndex state.
 */
class CandidateMatcher {
  private expressions: { [key: string]: RegExp } = Object.create(null);
  private expressionCount = 0;
  private readonly cacheLimit = 16384;

  match(
    input: string,
    candidates: { [key: string]: string },
    caseSensitive = false
  ): { candidateKey: string; candidateValue: string } | Record<string, never> {
    const keys = Object.keys(candidates);
    let longestKey: string | undefined;

    for (let index = 0; index < keys.length; index++) {
      const key = keys[index];
      // Equal-length matches retain Object.keys order, just like stable sorting.
      if (longestKey !== undefined && key.length <= longestKey.length) continue;

      const cacheKey = `${caseSensitive ? "s" : "i"}:${key}`;
      let expression = this.expressions[cacheKey];
      if (!expression) {
        if (this.expressionCount >= this.cacheLimit) this.clear();
        expression = new RegExp(
          `${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          caseSensitive ? "" : "i"
        );
        this.expressions[cacheKey] = expression;
        this.expressionCount++;
      }

      if (expression.test(input)) longestKey = key;
    }

    return longestKey === undefined
      ? {}
      : { candidateKey: longestKey, candidateValue: candidates[longestKey] };
  }

  clear(): void {
    this.expressions = Object.create(null);
    this.expressionCount = 0;
  }
}

export default CandidateMatcher;