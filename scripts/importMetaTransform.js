/**
 * Jest transform that handles import.meta.url for CommonJS compatibility.
 * Replaces import.meta.url with a require-based equivalent.
 */
module.exports = {
  process(sourceText, sourcePath) {
    // Replace import.meta.url with a CommonJS equivalent
    const transformed = sourceText.replace(
      /import\.meta\.url/g,
      `(typeof document !== "undefined" ? document.baseURI : "file://" + __filename)`
    );
    return { code: transformed };
  },
};
