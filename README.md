# PROMPTX AI

**Imagine it. Prompt it. Build it.**

PROMPTX AI is a cross-platform AI app, website and game development workspace. This first milestone is the frontend foundation; it does not yet include a connected AI code-generation service or isolated build runner.

## Included
- Responsive React + TypeScript workspace
- App, website, 2D game and 3D game project types
- Prompt-based project brief creation
- Starter prompts and project dashboard
- Product roadmap

## Run locally
Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

## Planned milestones
1. Workspace frontend
2. Authentication and persistent projects
3. AI planning and validated project specifications
4. Code generation with file diffs
5. Isolated build/test workers
6. Live preview and automated QA/repair
7. GitHub sync
8. Export and publishing

## Security
Keep AI provider keys on the server. Treat generated code as untrusted and run it only in isolated, resource-limited environments. Never execute arbitrary generated code on the API server.

## Current limitations
Project briefs are local to the browser session. AI planning, code generation, live builds, database persistence and publishing are not connected yet.

Proprietary — all rights reserved.