const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

function collectTestFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return collectTestFiles(fullPath);
    }
    return entry.name.endsWith(".test.js") ? [fullPath] : [];
  });
}

const files = collectTestFiles(path.resolve(".test-dist", "tests")).sort();
if (files.length === 0) {
  console.error("No compiled test files found in .test-dist/tests");
  process.exit(1);
}

const result = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
process.exit(result.status ?? 1);
