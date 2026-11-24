const http = require("node:http");
const { spawn } = require("node:child_process");
const { cpus } = require("node:os");
const path = require("node:path");

const isDev = process.env.NODE_ENV === "development";
const publicPort = parseInt(process.env.PORT || "3000", 10);
const numWorkers = Math.max(
  1,
  parseInt(process.env.WORKERS || String(Math.min(cpus().length, 4)), 10)
);
const baseWorkerPort = parseInt(process.env.WORKER_BASE_PORT || String(publicPort + 1), 10);
const startedAt = Date.now();

// Keep-alive HTTP agent for zero-overhead connection pooling to Next.js & Rust backends
const poolAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 15000,
  maxSockets: 256,
  maxFreeSockets: 64,
});

// Rust backend pool (supports comma-separated RUST_BACKEND_URLS for multi-instance LB)
const backendUrls = (
  process.env.RUST_BACKEND_URLS ||
  process.env.RUST_BACKEND_URL ||
  "http://127.0.0.1:8080"
)
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean)
  .map((raw) => {
    const parsed = new URL(raw);
    return {
      url: raw,
      hostname: parsed.hostname,
      port: parseInt(parsed.port || (parsed.protocol === "https:" ? "443" : "80"), 10),
      active: 0,
      healthy: true,
      failures: 0,
    };
  });

const workers = [];
let shuttingDown = false;

function spawnWorker(index) {
  const port = baseWorkerPort + index;
  const nextBin = path.join(__dirname, "node_modules", "next", "dist", "bin", "next");
  const cmd = isDev ? "dev" : "start";

  const child = spawn(process.execPath, [nextBin, cmd, "-p", String(port), "-H", "127.0.0.1"], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "inherit", "inherit"],
  });

  const entry = {
    id: index + 1,
    port,
    process: child,
    active: 0,
    healthy: false,
    restarts: workers[index]?.restarts || 0,
  };
  workers[index] = entry;

  // Poll worker readiness
  const probe = setInterval(() => {
    if (shuttingDown) {
      clearInterval(probe);
      return;
    }
    const req = http.get({ hostname: "127.0.0.1", port, path: "/", timeout: 2000 }, (res) => {
      res.resume();
      entry.healthy = res.statusCode < 500;
      if (entry.healthy) clearInterval(probe);
    });
    req.on("error", () => {});
    req.on("timeout", () => req.destroy());
  }, 500);

  child.on("exit", (code, signal) => {
    clearInterval(probe);
    entry.healthy = false;
    if (shuttingDown) return;
    entry.restarts += 1;
    const backoff = Math.min(10000, 500 * Math.pow(2, Math.min(entry.restarts - 1, 4)));
    console.warn(
      `[BDS LB] Worker #${entry.id} (port ${port}) exited (code=${code}, signal=${signal}). Restarting in ${backoff}ms...`
    );
    setTimeout(() => {
      if (!shuttingDown) spawnWorker(index);
    }, backoff);
  });
}

function pickLeastConn(pool) {
  const healthy = pool.filter((item) => item.healthy);
  const candidates = healthy.length > 0 ? healthy : pool;
  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].active < best.active) best = candidates[i];
  }
  return best;
}

function proxyRequest(req, res, target, label, onFail) {
  const startNs = process.hrtime.bigint();
  target.active += 1;
  let settled = false;

  const done = () => {
    if (!settled) {
      settled = true;
      target.active = Math.max(0, target.active - 1);
    }
  };

  const proxyReq = http.request(
    {
      hostname: target.hostname || "127.0.0.1",
      port: target.port,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        "x-forwarded-for": req.headers["x-forwarded-for"] || req.socket.remoteAddress || "",
        "x-forwarded-host": req.headers.host || "",
      },
      agent: poolAgent,
    },
    (proxyRes) => {
      const ms = Number(process.hrtime.bigint() - startNs) / 1e6;
      const headers = {
        ...proxyRes.headers,
        "x-lb-worker": label,
        "x-response-time": `${ms.toFixed(1)}ms`,
      };
      res.writeHead(proxyRes.statusCode || 502, headers);
      proxyRes.pipe(res);
      proxyRes.on("end", done);
    }
  );

  proxyReq.on("error", (err) => {
    done();
    if (onFail && !res.headersSent) {
      onFail(err);
    } else if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Upstream unavailable" }));
    }
  });

  res.on("close", done);
  req.pipe(proxyReq);
}

console.log(`[BDS L7 Load Balancer] Starting ${numWorkers} Next.js worker(s) behind port ${publicPort}...`);
for (let i = 0; i < numWorkers; i++) {
  spawnWorker(i);
}

const server = http.createServer((req, res) => {
  if (req.url === "/_lb/health") {
    const mem = process.memoryUsage();
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(
      JSON.stringify({
        status: "ok",
        uptime_secs: Math.floor((Date.now() - startedAt) / 1000),
        rss_mb: Math.round(mem.rss / 1048576),
        workers: workers.map((w) => ({
          id: w.id,
          port: w.port,
          healthy: w.healthy,
          active: w.active,
          restarts: w.restarts,
        })),
        backends: backendUrls.map((b) => ({
          url: b.url,
          healthy: b.healthy,
          active: b.active,
        })),
      })
    );
    return;
  }

  // Route /api/* directly to the Rust backend pool with least-connections + failover
  if (req.url && req.url.startsWith("/api/") && backendUrls.length > 0) {
    const backend = pickLeastConn(backendUrls);
    proxyRequest(req, res, backend, `rust:${backend.port}`, () => {
      backend.healthy = false;
      setTimeout(() => {
        backend.healthy = true;
      }, 5000);
      const fallback = pickLeastConn(backendUrls);
      if (fallback !== backend) {
        proxyRequest(req, res, fallback, `rust:${fallback.port}`);
      } else if (!res.headersSent) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Backend service unavailable" }));
      }
    });
    return;
  }

  // Route frontend SSR & static assets to least-connections Next.js worker
  const worker = pickLeastConn(workers);
  proxyRequest(req, res, worker, `next-${worker.id}:${worker.port}`, () => {
    worker.healthy = false;
    const fallback = pickLeastConn(workers);
    if (fallback !== worker) {
      proxyRequest(req, res, fallback, `next-${fallback.id}:${fallback.port}`);
    } else if (!res.headersSent) {
      res.writeHead(503, { "Content-Type": "text/plain" });
      res.end("Service warming up, please retry.");
    }
  });
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.listen(publicPort, "0.0.0.0", () => {
  console.log(`[BDS L7 Load Balancer] Listening on http://0.0.0.0:${publicPort}`);
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[BDS L7 Load Balancer] Received ${signal}, draining connections...`);
  server.close(() => {
    for (const w of workers) {
      try {
        w.process.kill("SIGTERM");
      } catch {}
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 8000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
