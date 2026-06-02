# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**Storix** — a professional story-writing platform: rich-text writing, AI assistance,
real-time collaboration, story-bible planning (characters/worlds/research/notes), and
export/publishing. See `README.md` for the full feature list.

It is a **full-stack monorepo** with three top-level parts:

- **`frontend/`** — Next.js 14 (App Router), React 18, TypeScript, Tailwind + shadcn/ui
- **`backend/`** — Node/Express + Prisma + PostgreSQL, with Socket.io real-time
- **root** — `docker-compose.yml`, `env.frontend.example` / `env.backend.example`, `scripts/`, and shared docs

Auth is **Clerk** on both sides; **PostgreSQL** and **Redis** run via Docker
(`docker-compose.yml`). Each of `frontend/` and `backend/` has its own `package.json`,
`tsconfig.json`, and `Dockerfile` — there is no root `package.json`.

## Commands

Frontend (run from `frontend/` — `frontend/package.json`):

```bash
cd frontend
npm run dev          # next dev on :7430 (expects backend on http://localhost:7431)
npm run build        # next build
npm start            # next start (serve production build)
npm run lint         # next lint (eslint-config-next)
npm run type-check   # tsc --noEmit
```

Backend (run from `backend/` — `backend/package.json`):

```bash
cd backend
npm run dev          # nodemon src/index.ts (Express + Socket.io on :7431)
npm run build        # tsc -> dist/
npm start            # validate-env (prestart) then node dist/index.js
npm run lint         # eslint src --ext .ts
npm run type-check   # tsc --noEmit
npm run validate-env # ts-node src/scripts/validate-env.ts (also runs before `start`)

# Prisma (schema-push workflow — uses db push, not migrate):
npx prisma generate  # regenerate client after editing schema.prisma
npx prisma db push   # sync schema.prisma to the DB
npx prisma studio    # inspect the DB
```

Infra & first-time setup:

```bash
./scripts/setup.sh                       # installs deps, starts Docker Postgres+Redis+RustFS, pushes schema
./scripts/dev.sh                         # starts Docker services + frontend (:7430) + backend (:7431) in one command
# or manually:
docker compose up -d postgres redis rustfs   # Postgres (:5432) + Redis (:6379) + RustFS (:9000/:9001)
cp env.frontend.example frontend/.env.local  # frontend env (NEXT_PUBLIC_CLERK_*, CLERK_SECRET_KEY, NEXT_PUBLIC_API_URL)
cp env.backend.example  backend/.env         # backend env (DATABASE_URL, CLERK_*, AI keys, file storage)
```

The two env templates are **non-overlapping** — frontend-only vars live in `env.frontend.example`,
backend-only vars in `env.backend.example`. Don't merge them; duplicate keys (e.g. `CLERK_SECRET_KEY`
appearing twice in one file) cause the later value to silently win.
PostgreSQL/Redis are containerized — you do **not** need a local Postgres install. The default
`DATABASE_URL` (`postgresql://storix:storix123@localhost:5432/storix`) matches the Docker
service. Redis is optional (caching/sessions). `docker compose up` can also run the
`backend`/`frontend` services themselves.

## Architecture

**Data flow (single source of truth = backend Prisma DB):**

```
React component
  → React Query hook (frontend/src/hooks/use-*.ts)
    → API client (frontend/src/lib/api.ts: projectApi / chatApi / researchApi ...)
      → fetch ${NEXT_PUBLIC_API_URL}/api/...  (Bearer Clerk JWT)
        → Express route (backend/src/routes/)
          → controller (backend/src/controllers/) → Prisma → PostgreSQL
```

The frontend has **no direct DB access** — everything goes through the REST API. Real-time
collaboration goes over **Socket.io** (`backend/src/services/socketService.ts`, wired in
`backend/src/index.ts`) plus **Yjs / y-websocket** for collaborative editing.

**State management:** server state is handled by **TanStack React Query**
(`frontend/src/lib/query-client.tsx`, default `staleTime: 60s`). Write data-fetching as React
Query hooks under `frontend/src/hooks/` and call the typed API client in
`frontend/src/lib/api.ts` — follow the existing `useProjects` / `useCreateProject` pattern
(`useQuery` + `useMutation` with `invalidateQueries`). (`zustand` is in
`frontend/package.json` and `@/store/*` is aliased in `frontend/tsconfig.json`, but there is
currently **no `frontend/src/store/` directory** and no zustand usage — keep server data in
React Query.)

## Frontend (`frontend/src/`)

- `app/` — Next.js App Router.
  - `layout.tsx` — root providers: `ClerkProvider`, React Query provider, `ThemeProvider`
    (next-themes), `FontProvider`, `Toaster`.
  - `page.tsx` — landing; redirects authenticated users to `/dashboard`.
  - `sign-in/`, `sign-up/` — Clerk catch-all auth pages.
  - `dashboard/` — main app: `page.tsx`, `project/` (list), `project/[id]/` (editor),
    `settings/`.
  - `api/export/epub/route.ts` — server route for EPUB export.
  - `middleware.ts` — Clerk route protection for `/dashboard(.*)` and `/api/*`.
- `components/` — grouped by area: `ui/` (shadcn/ui primitives), `dashboard/`, `editor/`,
  `project/`, `chat/`, `sidebar/`, `story-bible/`. Key components: `RichTextEditor` (TipTap
  with image/link/math (KaTeX)/Mermaid extensions), `AiChat`, `ProjectWorkspace` /
  `EnhancedProjectWorkspace`, `StoryBibleSections`, `theme-provider.tsx`.
- `lib/` — `api.ts` (typed REST client), `query-client.tsx`.
- `hooks/` — React Query data hooks (e.g. `use-projects.ts`).
- `contexts/` — `font-context.tsx` (`useFont`, 5 font pairings, persisted to localStorage).

> Path aliases (`frontend/tsconfig.json`): `@/*` → `frontend/src/*` (plus `@/components`,
> `@/lib`, `@/hooks`, `@/types`, `@/store`).

## Backend (`backend/src/`)

- `index.ts` — Express + Socket.io server entry.
- `routes/` ↔ `controllers/` — one pair per domain. Controllers verify the Clerk user via
  `getOrCreateUser(clerkId)` and scope all Prisma queries by `userId` for authorization.
- `middleware/` — `auth.ts` (verifies Clerk Bearer token, sets `req.userId`),
  `errorHandler.ts`.
- `services/` — `aiService.ts` (multi-provider: OpenAI / Anthropic / Google / Ollama),
  `fileStorageService.ts` (object storage via the `services/storage/` provider abstraction:
  `rustfs` / `s3` / `gcs`, per `FILE_STORAGE_TYPE`; RustFS is the local-dev default),
  `socketService.ts` (`setupSocketHandlers`).
- `config/` — `env.ts` (Zod-validated env), `swagger.ts` (API docs served at `/api-docs`).
- `utils/logger.ts` — Winston logging.
- `prisma/schema.prisma` — the data model. Core entities: `User`, `Project`, `Chapter`,
  `Character`, `World`, `Research`/`ResearchFile`, `Note`, collaboration
  (`ProjectCollaborator`, `Comment`, `Highlight`, `Feedback`, `Version`), AI chat
  (`Chat`, `ChatMessage`, `AIModel`), plus `File`. Edit the schema, then `prisma generate` +
  `prisma db push`.

## Conventions

- **TypeScript everywhere**, `strict: true`. Each package has its own `tsconfig.json`; import
  via the `@/*` aliases (resolve to that package's `src/`).
- Styling: **Tailwind** (`frontend/tailwind.config.js`) + shadcn/ui; class merging via
  `clsx` + `tailwind-merge` (`cn` helper). Theme via **next-themes** (`data-theme`/class).
- Forms: **react-hook-form** + **zod** for validation (zod is also used backend-side).
- Run `npm run lint` and `npm run type-check` (in the relevant package) before finishing.
- **No i18n** and **no test setup** currently exist — there are no test files or test
  scripts. If you add tests, also add the runner config and a `test` script.
- Frontend talks to the backend at `NEXT_PUBLIC_API_URL` (default `http://localhost:7431`);
  the API client and Socket client read it from env — keep new endpoints behind
  `frontend/src/lib/api.ts`.
