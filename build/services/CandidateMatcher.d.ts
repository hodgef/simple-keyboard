/**
 * Literal suffix matching with the same RegExp case rules as the legacy matcher.
 * Cache expressions, not candidate keys/values: callers may mutate dictionaries
 * directly between key presses. Non-global expressions have no lastIndex state.
 */
declare class CandidateMatcher {
    private expressions;
    private expressionCount;
    private readonly cacheLimit;
    match(input: string, candidates: {
        [key: string]: string;
    }, caseSensitive?: boolean): {
        candidateKey: string;
        candidateValue: string;
    } | Record<string, never>;
    clear(): void;
}
export default CandidateMatcher;
