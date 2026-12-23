/**
 * Babel plugin to transform import.meta.url for CommonJS compatibility.
 * Replaces import.meta.url with a require-based equivalent.
 */
module.exports = function ({ types: t }) {
  return {
    name: "transform-import-meta-url",
    visitor: {
      MemberExpression(path) {
        const { node } = path;
        // Match import.meta.url
        if (
          node.object.type === "MetaProperty" &&
          node.object.meta.name === "import" &&
          node.object.property.name === "meta" &&
          node.property.name === "url"
        ) {
          // Replace with: (typeof window !== "undefined" && window.location ? window.location.href : "http://localhost/")
          path.replaceWith(
            t.conditionalExpression(
              t.logicalExpression(
                "&&",
                t.binaryExpression(
                  "!==",
                  t.unaryExpression("typeof", t.identifier("window")),
                  t.stringLiteral("undefined")
                ),
                t.memberExpression(t.identifier("window"), t.identifier("location"))
              ),
              t.memberExpression(
                t.memberExpression(t.identifier("window"), t.identifier("location")),
                t.identifier("href")
              ),
              t.stringLiteral("http://localhost/")
            )
          );
        }
      },
    },
  };
};
