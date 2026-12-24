# PROMPTX AI

**Imagine it. Prompt it. Build it.**

PROMPTX AI is a cross-platform AI app, website and game development workspace. This repository now includes the React workspace and a first server-side AI planning API.

## Current capabilities
- Responsive React + TypeScript workspace
- App, website, 2D game and 3D game project types
- AI project planning endpoint (server-side provider key)
- Structured plans with features, architecture, milestones and risks
- Basic request validation, body-size limits, rate limiting and provider timeout
- Vite development proxy to the API

## Requirements
Node.js 20.19+ or 22.12+.

## Configure the AI provider
Copy `.env.example` to `.env` and set `AI_API_KEY`. The default endpoint is OpenAI-compatible Chat Completions. You may set `AI_BASE_URL` and `AI_MODEL` for a compatible provider.

**Important:** Keep `AI_API_KEY` on the server. Never place it in a `VITE_*` variable or commit your real `.env` file.

## Run locally
```bash
npm install
npm run dev
```
The Vite app runs at http://localhost:5173 and proxies `/api` requests to the planning API at http://localhost:8787.

Production frontend build:
```bash
npm run build
```

Run the API alone:
```bash
npm run start
```

## API
- `GET /api/health` — reports service status and whether an AI key is configured.
- `POST /api/plan` — accepts JSON: `{ "kind": "3D Game", "prompt": "..." }`; returns a structured project plan.
- `POST /api/generate` — returns reviewable project source files from a brief and approved plan.
- `POST /api/build` — validates generated Godot 2D/3D game files in an isolated Docker container.

## Isolated Godot build runner
The build runner is opt-in. Install Docker on the machine running the API and configure `PROMPTX_GODOT_RUNNER_IMAGE` to a trusted image that contains the Godot 4 executable (`godot`). The image is not downloaded automatically. Then set `PROMPTX_BUILD_ENABLED=true` only after reviewing and hardening the host's Docker setup.

The runner currently supports Godot 2D/3D projects only. Each check uses a temporary folder and a separate container with networking disabled, a read-only container filesystem, CPU/memory/process limits, dropped Linux capabilities, and a 90-second timeout. The temporary project is deleted after the check. This is a development baseline, not a guarantee against every container escape; use a dedicated isolated worker host for public production workloads. Never mount the Docker socket into generated project containers.

## Architecture
- `src/` — React workspace
- `server/index.mjs` — planning, generation and build API routes
- `server/build-runner.mjs` — temporary-file and Docker isolation boundary
- AI provider secrets remain on the server

## Safety and execution boundary
The planning service produces a plan; it does not execute generated code. Generated code must be treated as untrusted. The next build-runner milestone must use isolated, resource-limited containers or a managed sandbox, with network and filesystem restrictions. Never execute arbitrary generated code inside this API server.

## Roadmap
1. Workspace and project planning API
2. Persistent accounts and project storage
3. Code generation with reviewable files
4. Isolated Godot validation runner (initial implementation)
5. Additional build environments, live preview and automated QA/repair
6. GitHub sync, export and publishing

PROMPTX AI is a developing product foundation. It does not yet generate full applications or commercial-scale games automatically.

### AI source generation

```http
POST /api/generate
Content-Type: application/json

{
  "kind": "3D Game",
  "prompt": "Build a small 3D football prototype...",
  "plan": { "projectName": "Example", "summary": "...", "features": [], "milestones": [] }
}
```

The endpoint returns a bounded set of reviewable source files (`path`, `language`, `purpose`, and `content`). It validates relative paths, rejects hidden/secret locations, limits the response to 8 files and 60 KB total, and never executes generated code. The workspace displays the returned files for review. A separate isolated build worker, validation pipeline, and export flow are still future milestones.
