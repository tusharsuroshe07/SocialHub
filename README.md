# Social Hub

An Instagram-style visual social media app built step by step with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Neon PostgreSQL**, **Prisma 7**, **Auth.js v5**, **Cloudinary**, **Zod**, **React Hook Form**, **Vitest**, and **Docker**.

> **Design rule:** Strictly Instagram-style—every post requires a photo or video (`IMAGE | VIDEO`) with an optional caption (no text-only status posts or Facebook-style wall features).

---

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Next.js `16.5` (App Router) | Server Components, Server Actions, Route Handlers, `proxy.ts` route protection |
| TypeScript | End-to-end type safety |
| Tailwind CSS v4 + shadcn/ui | Responsive UI, dark/light theme (`next-themes`), toast notifications (`sonner`) |
| Neon PostgreSQL | Serverless Postgres (`DATABASE_URL` pooled for runtime, `DIRECT_URL` unpooled for migrations) |
| Prisma ORM `7.10` | Schema, migrations, typed queries (`@prisma/adapter-pg` + `prisma.config.ts`) |
| Auth.js v5 (`next-auth@beta`) | JWT sessions with Credentials (`bcryptjs`) + optional env-gated Google/GitHub OAuth |
| Cloudinary | Direct signed browser uploads for photos/videos + best-effort cleanup |
| Zod + React Hook Form | Shared client/server validation with inline field errors |
| Vitest | Unit tests for validations, username generation, and action guards |
| Docker + GitHub Actions | Optional `local-db` / `prod` Compose profiles & CI checks (`typegen`, `tsc`, `lint`, `vitest`) |

---

## Progress

- [x] **Milestone 1** — Project setup, Tailwind v4, `shadcn/ui`, dark/light theme, responsive Instagram shell
- [x] **Milestone 2** — Neon PostgreSQL, Prisma 7 schema & migration (`20261228085746_init`), idempotent seed, `docker-compose.yml`
- [x] **Milestone 3** — Shared Zod validation, Vitest unit tests, Auth.js v5, `/login`, `/register`, `src/proxy.ts`
- [x] **Milestone 4** — Direct signed Cloudinary uploads, `/u/[username]`, `/settings/profile`, `/search`, Follow graph, live Suggested rail
- [x] **CI** — GitHub Actions workflow (`.github/workflows/ci.yml`)
- [ ] **Milestone 5** — Media-first `/create` composer, Home Following feed, 3-column `/explore` grid, cursor pagination
- [ ] **Milestone 6** — Optimistic likes & bookmarks, private Saved tab, split `/p/[id]` + comments CRUD, skeletons/error states, production `Dockerfile`

---

## Project Structure

```text
social-app/
├── .github/workflows/ci.yml   # GitHub Actions CI (typegen, tsc, lint, vitest)
├── docker-compose.yml         # Optional `local-db` (Postgres 16) & `prod` profiles
├── prisma.config.ts           # Prisma 7 CLI config (DIRECT_URL + seed command)
├── prisma/
│   ├── schema.prisma          # User, Account, Session, Post, Like, Bookmark, Comment, Follow
│   ├── seed.ts                # Idempotent demo data script
│   └── migrations/            # Applied SQL migrations
├── src/
│   ├── app/
│   │   ├── (auth)/            # Public /login & /register pages
│   │   ├── (app)/             # Protected app shell (/, /search, /u/[username], /settings/profile)
│   │   └── api/               # Auth.js handler, /api/uploads/sign, /api/users/search
│   ├── components/            # layout/, auth/, profile/, shared/, ui/ (shadcn/ui)
│   ├── lib/                   # prisma, auth, auth.config, cloudinary, username, validations/, queries/, actions/
│   ├── types/next-auth.d.ts   # Session & JWT module augmentation
│   └── proxy.ts               # Next.js 16 route protection proxy
└── tests/                     # Vitest unit tests (19 passing)
```

---

## Local Setup

### 1. Install dependencies

```bash
npm install
```

*(Automatically runs `prisma generate` via `postinstall`.)*

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials:

```env
# Neon PostgreSQL
DATABASE_URL="postgresql://...pooler...?sslmode=require"
DIRECT_URL="postgresql://...unpooled...?sslmode=require"

# Auth.js (generate with: openssl rand -base64 32)
AUTH_SECRET=""

# Optional OAuth providers (buttons show only when configured)
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
AUTH_GITHUB_ID=""
AUTH_GITHUB_SECRET=""

# Cloudinary (both cloud names must match exactly)
CLOUDINARY_CLOUD_NAME=""
CLOUDINARY_API_KEY=""
CLOUDINARY_API_SECRET=""
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=""
```

> **Note:** Never commit `.env`—it is gitignored.

### 3. Run migrations & seed demo data

```bash
npx prisma migrate dev
npm run db:seed
```

Optional offline PostgreSQL via Docker:

```bash
docker compose --profile local-db up -d db
```

**Seeded demo account:**
- Email: `maya@pulse.demo`
- Password: `Password123!`

### 4. Start the dev server

```bash
npm run dev
```

Open `http://localhost:3000` (unauthenticated visitors are redirected to `/login`).

---

## Scripts & Verification

```bash
npm run dev          # Start Next.js dev server
npm run build        # Production build
npm run lint         # ESLint
npx next typegen     # Generate Next.js 16 route types
npx tsc --noEmit     # TypeScript type check
npx vitest run       # Run Vitest unit tests
npm run db:seed      # Re-run idempotent Prisma seed
```

All pushes and pull requests to `main` automatically run `next typegen`, `tsc --noEmit`, `eslint`, and `vitest run` via GitHub Actions.
