module.exports = {
  apps: [
    {
      name: "bds-rust-backend",
      script:
        process.platform === "win32"
          ? "./backend/target/release/bds-backend.exe"
          : "./backend/target/release/bds-backend",
      interpreter: "none",
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "production",
        RUST_BACKEND_HOST: "127.0.0.1",
        RUST_BACKEND_PORT: "8080",
      },
    },
    {
      name: "bds-digital-platform",
      script: "./cluster.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        RUST_BACKEND_URL: "http://127.0.0.1:8080",
      },
    },
  ],
};
