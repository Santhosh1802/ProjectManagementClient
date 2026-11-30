# DevFlow Frontend (`come-dev`)

React + TypeScript + Vite single-page / progressive web application for the DevFlow Project Management SaaS platform.

## Tech Stack
* **Core**: React 19, TypeScript (strict), Vite, React Router
* **UI & Styling**: Tailwind CSS, `shadcn/ui` (Base UI primitives), `vanilla-calendar-pro`, Lucide Icons, Excalidraw
* **State & Data**: TanStack Query (server state & optimistic cache invalidation), Redux Toolkit (auth, workspace, theme & global UI state)
* **Forms & Validation**: React Hook Form + Zod
* **Testing**: Vitest + React Testing Library (`jsdom`)

## Directory Layout
* `src/components/` — `ui/` (`shadcn/ui`), `layout/` (app shell & guards), `common/` (shared primitives), `shortcuts/`, `theme/`, `marketing/`
* `src/features/` — Self-contained domain modules (`auth`, `workspaces`, `projects`, `tasks`, `workflow`, `chat`, `whiteboard`, `comments`, `attachments`, `notifications`, `analytics`, `activity`, `savedviews`, `search`, `superadmin`, `users`, `realtime`, `accessibility`)
* `src/pages/` — Lazy-loaded route entry points grouped by domain (`app/dashboard`, `app/projects`, `app/tasks`, `app/collaboration`, `app/users`, `app/admin`, `public/auth`, `public/legal`)

See [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) for the full directory tree and architectural conventions.

## Scripts
```bash
npm run dev       # Start dev server on http://localhost:4321
npx vitest run    # Run unit and integration test suites
npm run build     # Type-check (tsc -b) and build production bundle
```
