import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const children = [];
let stopped = false;
function launch(command, args) {
  const child = spawn(command, args, {
    stdio: "inherit",
    env: process.env,
    detached: process.platform !== "win32",
  });
  children.push(child);
  child.on("exit", (code) => {
    if (!stopped && code) {
      console.error(`${command} exited with ${code}.`);
      shutdown(code);
    }
  });
  return child;
}
function shutdown(code = 0) {
  if (stopped) return;
  stopped = true;
  for (const child of children) {
    try {
      if (process.platform !== "win32") process.kill(-child.pid, "SIGTERM");
      else child.kill("SIGTERM");
    } catch {}
  }
  setTimeout(() => process.exit(code), 300);
}
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
async function reachable(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok;
  } catch {
    return false;
  }
}

function backendUrl() {
  if (!existsSync(".env.local")) return null;
  return (
    readFileSync(".env.local", "utf8").match(/^VITE_CONVEX_URL=(\S+)/m)?.[1] ||
    null
  );
}
if (!backendUrl() || !(await reachable(backendUrl() + "/version")))
  launch("pnpm", ["exec", "convex", "dev", "--typecheck", "disable"]);
let configured = false;
for (let i = 0; i < 120 && !stopped; i++) {
  if (backendUrl() && (await reachable(backendUrl() + "/version"))) {
    configured = true;
    break;
  }
  await delay(1000);
}
if (!configured) {
  console.error(
    "Local Convex did not become ready. Run pnpm dev:backend to inspect its error.",
  );
  shutdown(1);
} else {
  if (!(await reachable("http://127.0.0.1:8765/health")))
    launch("uv", [
      "run",
      "--project",
      "services/inference",
      "--extra",
      "ai",
      "python",
      "services/inference/server.py",
    ]);
  if (!(await reachable("http://127.0.0.1:5173")))
    launch("pnpm", ["exec", "vite", "--host", "127.0.0.1", "--port", "5173"]);
  console.log(
    "\nASPEn: http://127.0.0.1:5173\nProject imports and AI run locally. Press Ctrl+C to stop services started by this command.\n",
  );
  process.stdin.resume();
}
