# The API server as one image: the built bundle, its production dependencies,
# and the Typst binary that draws cards. Live games are held in memory, so run
# one instance of it.
#
# Every dependency must resolve from npm: @classicalmoser/prevail-rules and
# -contracts, and the dev-only @classicalmoser/oxlint-config. A `link:` sibling
# does not exist inside a build, so none may be one.

ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-slim AS build
WORKDIR /app
RUN npm install --global pnpm@11.5.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json tsdown.config.ts ./
COPY src ./src
RUN pnpm build
# Leave only what the bundle imports at run time.
RUN pnpm prune --prod

FROM node:${NODE_VERSION}-slim AS typst
ARG TYPST_VERSION=0.15.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
  && rm -rf /var/lib/apt/lists/*
# The machine's own architecture, not BuildKit's TARGETARCH: App Platform builds
# with kaniko, which leaves that variable empty.
RUN case "$(uname -m)" in \
    x86_64) triple=x86_64-unknown-linux-musl ;; \
    aarch64) triple=aarch64-unknown-linux-musl ;; \
    *) echo "unsupported arch $(uname -m)" >&2; exit 1 ;; \
  esac \
  && curl -fsSL "https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/typst-${triple}.tar.xz" \
    | tar -xJ --strip-components=1 -C /usr/local/bin "typst-${triple}/typst"

FROM node:${NODE_VERSION}-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    TRUST_PROXY=true
WORKDIR /app
COPY --from=typst /usr/local/bin/typst /usr/local/bin/typst
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# Templates, icons and the font the renderer copies into each render.
COPY card-renderer ./card-renderer
USER node
EXPOSE 8080
# Secrets (database, Auth0, R2) come from the platform's environment, not the image.
CMD ["node", "dist/main.js"]
