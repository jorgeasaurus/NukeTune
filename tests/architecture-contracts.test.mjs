import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { INTUNE_CATEGORIES } from "../src/lib/intune/categories.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");

/**
 * Recursively collects files matching `pattern` under `dir`.
 *
 * @param {string} dir
 * @param {RegExp} pattern
 * @returns {string[]}
 */
function walk(dir, pattern) {
  /** @type {string[]} */
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(fullPath, pattern));
    } else if (pattern.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Strips block and line comments while preserving string literals so regex
 * import extraction never matches commented-out code.
 *
 * @param {string} source
 * @returns {string}
 */
function stripComments(source) {
  return source.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (match) => (match.startsWith("/") ? "" : match),
  );
}

/**
 * Extracts static `import ... from "..."`, side-effect `import "..."`,
 * `export ... from "..."`, and dynamic `import("...")` specifiers.
 *
 * @param {string} source
 * @returns {string[]}
 */
function extractImportSpecifiers(source) {
  const cleaned = stripComments(source);
  /** @type {string[]} */
  const specifiers = [];
  const patterns = [
    /(?:^|[;\n])\s*import\s+(?:type\s+)?(?:[^;"'\n]+?\s+from\s+)?["']([^"']+)["']/g,
    /(?:^|[;\n])\s*export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of patterns) {
    for (const match of cleaned.matchAll(re)) {
      if (match[1]) specifiers.push(match[1]);
    }
  }
  return specifiers;
}

/**
 * @param {string} fromFile
 * @param {string} specifier
 * @returns {string | null}
 */
function resolveLocalImport(fromFile, specifier) {
  let target;
  if (specifier.startsWith("~/")) {
    target = path.join(SRC, specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    target = path.join(path.dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    target,
    `${target}.ts`,
    `${target}.tsx`,
    `${target}.js`,
    `${target}.jsx`,
    path.join(target, "index.ts"),
    path.join(target, "index.tsx"),
    path.join(target, "index.js"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return target;
}

/**
 * @param {string} absPath
 * @returns {string}
 */
function rel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join("/");
}

/**
 * Strict architectural layer hierarchy (see ADR-0001).
 * A file in layer L may only import from layers listed in ALLOWED_LAYERS[L].
 */
const ALLOWED_LAYERS = {
  types: new Set(["types"]),
  env: new Set(["env"]),
  styles: new Set(["styles"]),
  utils: new Set(["types", "utils"]),
  lib: new Set(["types", "env", "utils", "lib"]),
  store: new Set(["types", "utils", "lib", "store"]),
  hooks: new Set(["types", "utils", "lib", "store", "hooks"]),
  components: new Set(["types", "utils", "lib", "store", "hooks", "components"]),
  pages: new Set([
    "types",
    "env",
    "styles",
    "utils",
    "lib",
    "store",
    "hooks",
    "components",
    "pages",
  ]),
};

/**
 * @param {string} absPath
 * @returns {keyof typeof ALLOWED_LAYERS}
 */
function layerOf(absPath) {
  const relative = path.relative(SRC, absPath).split(path.sep);
  if (relative[0] === "env.js") return "env";
  return /** @type {keyof typeof ALLOWED_LAYERS} */ (relative[0]);
}

test("src/ forms a strict layered DAG with zero circular dependencies", () => {
  const codeFiles = walk(SRC, /\.(ts|tsx|js|jsx)$/);
  const uiDir = path.join(SRC, "components", "ui");
  const libDir = path.join(SRC, "lib");
  /** @type {Map<string, string[]>} */
  const graph = new Map();
  /** @type {string[]} */
  const layerViolations = [];

  for (const file of codeFiles) {
    const content = fs.readFileSync(file, "utf8");
    const fromLayer = layerOf(file);
    const allowed = ALLOWED_LAYERS[fromLayer];
    assert.ok(allowed, `unknown layer for ${rel(file)}`);

    /** @type {string[]} */
    const deps = [];
    for (const specifier of extractImportSpecifiers(content)) {
      const target = resolveLocalImport(file, specifier);
      if (!target || !target.startsWith(SRC)) continue;
      deps.push(target);

      const toLayer = layerOf(target);
      if (!allowed.has(toLayer)) {
        layerViolations.push(
          `${rel(file)} (${fromLayer}) -> ${rel(target)} (${toLayer})`,
        );
      }

      if (file.startsWith(uiDir) && target.startsWith(libDir)) {
        layerViolations.push(
          `${rel(file)} (components/ui) -> ${rel(target)} (lib)`,
        );
      }
    }
    graph.set(file, deps);
  }

  assert.deepEqual(layerViolations, [], "layer boundary violations");

  // Detect any file-level cycles via DFS.
  const visited = new Set();
  const inStack = new Set();
  /** @type {string[]} */
  const cycles = [];

  /**
   * @param {string} node
   * @param {string[]} trail
   */
  function dfs(node, trail) {
    visited.add(node);
    inStack.add(node);
    for (const next of graph.get(node) ?? []) {
      if (inStack.has(next)) {
        const start = trail.indexOf(next);
        cycles.push([...trail.slice(start), next].map(rel).join(" -> "));
      } else if (!visited.has(next)) {
        dfs(next, [...trail, next]);
      }
    }
    inStack.delete(node);
  }

  for (const file of codeFiles) {
    if (!visited.has(file)) dfs(file, [file]);
  }

  assert.deepEqual(cycles, [], "circular dependencies found in src/");
});

test("Microsoft Global Commercial cloud origins live only in commercialCloud.js", () => {
  const files = [
    ...walk(SRC, /\.(ts|tsx|js|jsx)$/),
    path.join(ROOT, "next.config.js"),
  ];
  const canonical = path.join(SRC, "lib", "msal", "commercialCloud.js");
  const cloudOriginRe =
    /https:\/\/(login\.microsoftonline\.com|graph\.microsoft\.com)/;

  const offenders = files
    .filter((file) => file !== canonical)
    .filter((file) => cloudOriginRe.test(fs.readFileSync(file, "utf8")))
    .map(rel);

  assert.deepEqual(
    offenders,
    [],
    "Hardcoded Microsoft cloud URLs must import from src/lib/msal/commercialCloud.js",
  );
});

test("NEXT_PUBLIC_* reads stay centralized and every key is declared in src/env.js", () => {
  const envFile = path.join(SRC, "env.js");
  const msalConfigFile = path.join(SRC, "lib", "msal", "msalConfig.ts");
  const allowedReaders = new Set([envFile, msalConfigFile]);

  const envSource = fs.readFileSync(envFile, "utf8");
  const declaredKeys = new Set(
    [...envSource.matchAll(/\b(NEXT_PUBLIC_[A-Z0-9_]+)\s*:/g)].map((m) => m[1]),
  );
  assert.ok(declaredKeys.size >= 2, "src/env.js declares NEXT_PUBLIC_* schema");

  const offenders = [];
  const undeclared = [];

  for (const file of walk(SRC, /\.(ts|tsx|js|jsx)$/)) {
    const source = stripComments(fs.readFileSync(file, "utf8"));
    const matches = [...source.matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g)];
    if (matches.length === 0) continue;

    if (!allowedReaders.has(file)) {
      offenders.push(rel(file));
    }
    for (const match of matches) {
      if (match[1] && !declaredKeys.has(match[1])) {
        undeclared.push(`${rel(file)}: ${match[1]}`);
      }
    }
  }

  assert.deepEqual(offenders, [], "Unexpected process.env.NEXT_PUBLIC_* readers");
  assert.deepEqual(undeclared, [], "Every NEXT_PUBLIC_* key must be declared in src/env.js");
});

test("legacy CSS aliases and dead CSS classes are absent from src/", () => {
  const forbiddenPatterns = [
    /--danger-red\b/,
    /--nuke-orange\b/,
    /--nuke-yellow\b/,
    /\bstagger-children\b/,
    /\bterminal-prompt\b/,
    /\bcursor-blink\b/,
  ];

  const offenders = [];
  for (const file of walk(SRC, /\.(ts|tsx|js|jsx|css)$/)) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(content)) {
        offenders.push(`${rel(file)} matched ${pattern}`);
      }
    }
  }

  assert.deepEqual(offenders, [], "Legacy tokens or dead classes found");
});

test("_document.tsx theme-color matches --void-black in globals.css", () => {
  const css = fs.readFileSync(path.join(SRC, "styles", "globals.css"), "utf8");
  const doc = fs.readFileSync(path.join(SRC, "pages", "_document.tsx"), "utf8");

  const voidBlack = css.match(/--void-black:\s*(#[0-9a-fA-F]{6})\s*;/)?.[1];
  const themeColor = doc.match(
    /<meta\s+name="theme-color"\s+content="(#[0-9a-fA-F]{6})"/,
  )?.[1];

  assert.ok(voidBlack, "--void-black defined in globals.css");
  assert.equal(themeColor, voidBlack, "theme-color meta matches --void-black");
});

test("every modal dialog component uses useModalA11y", () => {
  const dialogComponents = walk(path.join(SRC, "components"), /\.tsx$/).filter(
    (file) => /role="dialog"/.test(fs.readFileSync(file, "utf8")),
  );

  assert.ok(dialogComponents.length >= 3, "expected at least 3 modal dialogs");
  const missing = dialogComponents
    .filter((file) => !/useModalA11y/.test(fs.readFileSync(file, "utf8")))
    .map(rel);

  assert.deepEqual(missing, [], "All dialog components must use useModalA11y");
});

test("README category count matches INTUNE_CATEGORIES catalogue", () => {
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const match = readme.match(/across (\d+) Intune categories/);
  assert.ok(match, "README mentions Intune category count");
  assert.equal(Number(match[1]), INTUNE_CATEGORIES.length);
});
