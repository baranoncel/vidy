# Cloud Run job image that renders one vidy editor project with Remotion.
# Build from the repo root, so the composition source is in the context:
#   docker build -f services/render/Dockerfile -t vidy-render .
FROM node:22-bookworm-slim

# Shared libraries Remotion's headless Chrome needs (remotion.dev/docs/miscellaneous/linux-dependencies),
# plus fonts: the composition asks for Inter, with Liberation as the Arial
# fallback and Noto for scripts and emoji Inter does not cover.
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev \
    libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
    fonts-inter fonts-liberation fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    RENDER_BUNDLE_DIR=/app/bundle

WORKDIR /app
# Dependencies live at /app so both the job script and the bundled
# composition under /app/src resolve them from /app/node_modules.
COPY services/render/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY src/editor ./src/editor
COPY services/render/bundle.mjs services/render/render.mjs ./services/render/
# Bundle the composition and download Chrome Headless Shell now, not per job.
RUN node services/render/bundle.mjs

USER node
ENTRYPOINT ["node", "/app/services/render/render.mjs"]
