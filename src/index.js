import fs from "node:fs";
import path from "node:path";

function readJson(filePath) {
  const resolved = path.resolve(process.cwd(), filePath);
  const content = fs.readFileSync(resolved, "utf8");
  return JSON.parse(content);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function flatten(input, prefix = "") {
  const out = {};
  if (Array.isArray(input)) {
    input.forEach((item, index) => {
      const key = prefix ? `${prefix}[${index}]` : `[${index}]`;
      if (isObject(item) || Array.isArray(item)) {
        Object.assign(out, flatten(item, key));
      } else {
        out[key] = item;
      }
    });
    return out;
  }

  if (isObject(input)) {
    for (const [key, value] of Object.entries(input)) {
      const next = prefix ? `${prefix}.${key}` : key;
      if (isObject(value) || Array.isArray(value)) {
        Object.assign(out, flatten(value, next));
      } else {
        out[next] = value;
      }
    }
    return out;
  }

  out[prefix || "$"] = input;
  return out;
}

function compare(before, after) {
  const left = flatten(before);
  const right = flatten(after);

  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  const added = [];
  const removed = [];
  const changed = [];

  for (const key of [...keys].sort()) {
    const inLeft = Object.hasOwn(left, key);
    const inRight = Object.hasOwn(right, key);

    if (!inLeft && inRight) {
      added.push({ key, value: right[key] });
      continue;
    }

    if (inLeft && !inRight) {
      removed.push({ key, value: left[key] });
      continue;
    }

    if (left[key] !== right[key]) {
      changed.push({ key, before: left[key], after: right[key] });
    }
  }

  return { added, removed, changed };
}

function printSection(label, rows, formatter) {
  console.log(`\n${label} (${rows.length})`);
  if (!rows.length) {
    console.log("  - none");
    return;
  }
  rows.forEach((row) => console.log(`  - ${formatter(row)}`));
}

function usage() {
  console.log("Usage: node src/index.js <before.json> <after.json>");
  console.log("Example: node src/index.js sample/before.json sample/after.json");
}

function main() {
  const [beforePath, afterPath] = process.argv.slice(2);
  if (!beforePath || !afterPath || beforePath === "--help") {
    usage();
    return;
  }

  let before;
  let after;

  try {
    before = readJson(beforePath);
    after = readJson(afterPath);
  } catch (error) {
    console.error(`Failed to parse JSON: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const result = compare(before, after);

  console.log("rift: JSON Change Summary");
  printSection("Added", result.added, (x) => `${x.key} = ${JSON.stringify(x.value)}`);
  printSection("Removed", result.removed, (x) => `${x.key} (was ${JSON.stringify(x.value)})`);
  printSection("Changed", result.changed, (x) => `${x.key}: ${JSON.stringify(x.before)} -> ${JSON.stringify(x.after)}`);
}

main();
