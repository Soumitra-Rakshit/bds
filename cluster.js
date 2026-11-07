const cluster = require("node:cluster");
const http = require("node:http");
const { cpus } = require("node:os");
const next = require("next");

const dev = process.env.NODE_ENV === "development";
const port = parseInt(process.env.PORT || "3000", 10);
const numCPUs = Math.max(1, Math.min(cpus().length, 4));

if (cluster.isPrimary) {
  console.log(`[BDS Cluster Load Balancer] Master process ${process.pid} online.`);
  console.log(`[BDS Cluster Load Balancer] Initializing ${numCPUs} worker processes on port ${port}...`);

  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on("exit", (worker, code, signal) => {
    console.warn(`[BDS Cluster Monitor] Worker ${worker.process.pid} exited (code: ${code}, signal: ${signal}). Auto-recovering worker...`);
    cluster.fork();
  });
} else {
  const app = next({ dev, hostname: "0.0.0.0", port });
  const handle = app.getRequestHandler();

  app.prepare().then(() => {
    http.createServer((req, res) => {
      handle(req, res);
    }).listen(port, (err) => {
      if (err) throw err;
      console.log(`[BDS Worker ${process.pid}] Active and listening on port ${port}`);
    });
  });
}
