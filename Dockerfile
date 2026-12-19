FROM rust:1-slim-bookworm AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY backend/Cargo.toml backend/Cargo.lock* ./backend/
COPY backend/src ./backend/src

RUN cargo build --release --manifest-path backend/Cargo.toml

FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libssl3 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system bds \
    && useradd --system --gid bds --home-dir /app --shell /usr/sbin/nologin bds

WORKDIR /app
COPY --from=builder /app/backend/target/release/bds-backend /app/bds-backend
COPY --chown=bds:bds data /app/data
COPY --chown=bds:bds public/uploads /app/public/uploads
RUN mkdir -p /app/data /app/public/uploads && chown -R bds:bds /app/data /app/public/uploads

USER bds

ENV NODE_ENV=production
ENV BDS_PROJECT_ROOT=/app
ENV RUST_BACKEND_HOST=0.0.0.0

EXPOSE 8080
CMD ["/app/bds-backend"]
