import { babel } from "@rollup/plugin-babel";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";

// Browser bundle (script tag): sets window.Loop54.
// The CommonJS client build is configured in the "build-client" npm script.
export default {
  input: "src/loop54.js",
  output: { file: "lib/loop54-js-connector.js", format: "iife" },
  plugins: [
    resolve({ browser: true }),
    commonjs(),
    babel({ babelHelpers: "bundled", include: ["src/**", "node_modules/axios/**"] }),
  ],
};
