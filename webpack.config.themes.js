const config = require("./webpack.config");
const path = require("path");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");

module.exports = {
  ...config,
  entry: "./src/lib/components/css/Themes.css",
  output: { path:path.resolve(__dirname,"build"), filename:"themes.js", clean:false, chunkFormat:"array-push" },
  plugins: [new MiniCssExtractPlugin({ filename:"css/themes.css" })],
};