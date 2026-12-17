import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const command = args[0] ?? "dev";
const extraArgs = args.slice(1);

function canLoadNativeSwc() {
  if (process.env.NEXT_USE_WASM === "1") return false;
  try {
    const pkgDir = path.dirname(require.resolve("@next/swc-win32-x64-msvc/package.json"));
    const nodeFile = path.join(pkgDir, "next-swc.win32-x64-msvc.node");
    if (fs.existsSync(nodeFile)) {
      require(nodeFile);
      return true;
    }
  } catch {
    return false;
  }
  return process.platform !== "win32";
}

const nextBin = require.resolve("next/dist/bin/next");
const env = { ...process.env };
const finalArgs = [nextBin, command, ...extraArgs];

if (!canLoadNativeSwc()) {
  const wasmDir = path.dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
  env.NEXT_TEST_WASM_DIR = wasmDir;
  if ((command === "dev" || command === "build") && !extraArgs.includes("--webpack") && !extraArgs.includes("--turbopack")) {
    finalArgs.push("--webpack");
  }
}

const child = spawn(process.execPath, finalArgs, {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
