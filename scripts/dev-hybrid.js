const { spawn, execSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const BACKEND_DIR = path.join(ROOT_DIR, "backend");
const IS_WIN = process.platform === "win32";
const IS_PROD = process.argv.includes("--prod");

const CARGO_BIN = path.join(os.homedir(), ".cargo", "bin");

function findMingwBin() {
  if (!IS_WIN) return null;
  const roots = [
    path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages"),
    path.join(os.tmpdir(), "WinGet"),
  ];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith("BrechtSanders.WinLibs")) {
        for (const candidate of [
          path.join(root, entry.name, "mingw64", "bin"),
          path.join(root, entry.name, "extracted", "mingw64", "bin"),
        ]) {
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    }
  }
  return null;
}

const MINGW_BIN = findMingwBin();
const ENV_PATH = [CARGO_BIN, MINGW_BIN, process.env.PATH || ""]
  .filter(Boolean)
  .join(path.delimiter);

const RUST_PORT = parseInt(process.env.RUST_BACKEND_PORT || "8080", 10);
const NEXT_PORT = parseInt(process.env.PORT || "3000", 10);

const TARGET_PROFILE = IS_PROD ? "release" : "debug";
const RELEASE_BIN = path.join(
  BACKEND_DIR,
  "target",
  TARGET_PROFILE,
  IS_WIN ? "bds-backend.exe" : "bds-backend"
);

function getLatestSourceMtimeMs() {
  let latest = 0;
  const cargoToml = path.join(BACKEND_DIR, "Cargo.toml");
  if (fs.existsSync(cargoToml)) {
    latest = Math.max(latest, fs.statSync(cargoToml).mtimeMs);
  }
  const srcDir = path.join(BACKEND_DIR, "src");
  if (fs.existsSync(srcDir)) {
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".rs")) {
        const mtime = fs.statSync(path.join(srcDir, entry.name)).mtimeMs;
        latest = Math.max(latest, mtime);
      }
    }
  }
  return latest;
}

function isReleaseBinaryFresh() {
  if (!fs.existsSync(RELEASE_BIN)) return false;
  const binMtime = fs.statSync(RELEASE_BIN).mtimeMs;
  const srcMtime = getLatestSourceMtimeMs();
  return binMtime >= srcMtime;
}

function pipePrefixed(stream, prefix, target) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (line.length > 0) {
        target.write(`${prefix} ${line}\n`);
      } else {
        target.write("\n");
      }
    }
  });
  stream.on("end", () => {
    if (buf.length > 0) {
      target.write(`${prefix} ${buf}\n`);
    }
  });
}

function probeHealth(port) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: "127.0.0.1",
        port,
        path: "/api/health",
        timeout: 1000,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function killTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  try {
    if (IS_WIN) {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  } catch {
    try {
      child.kill();
    } catch {}
  }
}

async function main() {
  const sharedEnv = {
    ...process.env,
    PATH: ENV_PATH,
    BDS_PROJECT_ROOT: ROOT_DIR,
    RUST_BACKEND_PORT: String(RUST_PORT),
    RUST_BACKEND_URL: process.env.RUST_BACKEND_URL || `http://127.0.0.1:${RUST_PORT}`,
  };

  const nextEnv = IS_PROD && !sharedEnv.NODE_ENV
    ? { ...sharedEnv, NODE_ENV: "production" }
    : sharedEnv;

  let rustChild = null;
  let nextChild = null;
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    killTree(nextChild);
    killTree(rustChild);
    process.exit(code);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  process.on("exit", () => {
    killTree(nextChild);
    killTree(rustChild);
  });

  let crashHistory = [];
  let rebuildingRust = false;
  let rustWatcher = null;
  let watchTimer = null;

  function spawnRustDirect() {
    if (shuttingDown) return;
    if (!fs.existsSync(RELEASE_BIN)) {
      console.error(`[HYBRID] Binary not found: ${RELEASE_BIN}`);
      return;
    }
    console.log(`[HYBRID] Starting Rust Axum backend (${path.relative(ROOT_DIR, RELEASE_BIN)})...`);
    rustChild = spawn(RELEASE_BIN, [], {
      cwd: ROOT_DIR,
      env: sharedEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });

    pipePrefixed(rustChild.stdout, `[RUST :${RUST_PORT}]`, process.stdout);
    pipePrefixed(rustChild.stderr, `[RUST :${RUST_PORT}]`, process.stderr);

    rustChild.on("exit", (code, signal) => {
      if (shuttingDown || rebuildingRust) return;
      const now = Date.now();
      crashHistory = crashHistory.filter((t) => now - t < 15000);
      crashHistory.push(now);

      if (crashHistory.length >= 5) {
        console.error(`[HYBRID] Rust backend crashed ${crashHistory.length} times in 15s. Halting.`);
        shutdown(code || 1);
        return;
      }

      console.warn(`[HYBRID] Rust backend exited (code=${code}, signal=${signal}). Auto-restarting in 1s...`);
      setTimeout(() => {
        if (!shuttingDown && !rebuildingRust) {
          spawnRustDirect();
        }
      }, 1000);
    });
  }

  async function rebuildAndRestartRust() {
    if (shuttingDown || rebuildingRust) return;
    rebuildingRust = true;
    console.log("[HYBRID] Rust source changed. Rebuilding & restarting backend...");
    try {
      if (rustChild && !rustChild.killed) {
        if (IS_WIN) {
          try {
            execSync(`taskkill /PID ${rustChild.pid} /T /F`, { stdio: "ignore" });
          } catch {}
        } else {
          rustChild.kill("SIGTERM");
        }
        await sleep(300);
      }
      const cargoCmd = IS_WIN ? "cargo.exe" : "cargo";
      execSync(`"${cargoCmd}" build --manifest-path "${path.join(BACKEND_DIR, "Cargo.toml")}"`, {
        cwd: ROOT_DIR,
        env: sharedEnv,
        stdio: "inherit",
      });
      spawnRustDirect();
    } catch (err) {
      console.error("[HYBRID] Rust auto-rebuild failed:", err.message);
      if (!rustChild || rustChild.killed) {
        spawnRustDirect();
      }
    } finally {
      rebuildingRust = false;
    }
  }

  const alreadyHealthy = await probeHealth(RUST_PORT);
  let healthy = alreadyHealthy;

  if (alreadyHealthy) {
    console.log(`[HYBRID] Existing Rust backend already healthy on http://127.0.0.1:${RUST_PORT}. Reusing active instance.`);
  } else {
    if (!isReleaseBinaryFresh()) {
      console.log(`[HYBRID] Building Rust Axum backend binary via cargo build${IS_PROD ? " --release" : ""}...`);
      try {
        const cargoCmd = IS_WIN ? "cargo.exe" : "cargo";
        const releaseFlag = IS_PROD ? " --release" : "";
        execSync(`"${cargoCmd}" build${releaseFlag} --manifest-path "${path.join(BACKEND_DIR, "Cargo.toml")}"`, {
          cwd: ROOT_DIR,
          env: sharedEnv,
          stdio: "inherit",
        });
      } catch (err) {
        console.error("[HYBRID] Cargo build error:", err.message);
        if (!fs.existsSync(RELEASE_BIN)) {
          shutdown(1);
          return;
        }
        console.warn("[HYBRID] Falling back to pre-existing release binary.");
      }
    }

    spawnRustDirect();

    if (!IS_PROD) {
      const rustSrcDir = path.join(BACKEND_DIR, "src");
      if (fs.existsSync(rustSrcDir)) {
        rustWatcher = fs.watch(rustSrcDir, (_event, filename) => {
          if (!filename || !filename.endsWith(".rs")) return;
          if (watchTimer) clearTimeout(watchTimer);
          watchTimer = setTimeout(() => {
            void rebuildAndRestartRust();
          }, 600);
        });
      }
    }

    const deadline = Date.now() + 15000;
    while (Date.now() < deadline && !shuttingDown) {
      if (await probeHealth(RUST_PORT)) {
        healthy = true;
        break;
      }
      await sleep(300);
    }
  }

  if (shuttingDown) return;

  if (!healthy) {
    console.error(`[HYBRID] Rust backend did not become healthy on port ${RUST_PORT} within 15s.`);
    shutdown(1);
    return;
  }

  console.log(`[HYBRID] Rust backend healthy on http://127.0.0.1:${RUST_PORT}. Starting Next.js frontend...`);

  const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
  const nextArgs = [nextBin, IS_PROD ? "start" : "dev", "-p", String(NEXT_PORT)];

  nextChild = spawn(process.execPath, nextArgs, {
    cwd: ROOT_DIR,
    env: nextEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });

  pipePrefixed(nextChild.stdout, `[NEXT :${NEXT_PORT}]`, process.stdout);
  pipePrefixed(nextChild.stderr, `[NEXT :${NEXT_PORT}]`, process.stderr);

  nextChild.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`[HYBRID] Next.js frontend exited (code=${code}, signal=${signal}). Stopping Rust backend.`);
      shutdown(code || 0);
    }
  });
}

main().catch((err) => {
  console.error("[HYBRID] Fatal launcher error:", err);
  process.exit(1);
});
