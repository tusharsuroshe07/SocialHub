# Social Hub

An Instagram-style visual social media app built step by step with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Neon PostgreSQL**, **Prisma 7**, **Auth.js v5**, **Cloudinary**, **Zod**, **React Hook Form**, **Vitest**, and **Docker**.

> **Design rule:** Strictly Instagram-style—every post requires a photo or video (`IMAGE | VIDEO`) with an optional caption (no text-only status posts or Facebook-style wall features).

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Next.js `16.5` (App Router) | Server Components, Server Actions, Route Handlers, `proxy.ts` route protection, skeletons & error boundaries |
| TypeScript | End-to-end type safety |
| Tailwind CSS v4 + shadcn/ui | Responsive UI, dark/light theme (`next-themes`), toast notifications (`sonner`) |
| Neon PostgreSQL | Serverless Postgres (`DATABASE_URL` pooled for runtime, `DIRECT_URL` unpooled for migrations) |
| Prisma ORM `7.10` | Schema, migrations, typed queries (`@prisma/adapter-pg` + `prisma.config.ts`) |
| Auth.js v5 (`next-auth@beta`) | JWT sessions with Credentials (`bcryptjs`) + optional env-gated Google/GitHub OAuth |
| Cloudinary | Direct signed browser uploads for photos/videos + best-effort cleanup |
| Zod + React Hook Form | Shared client/server validation with inline field errors |
| Vitest | Unit tests for validations, username generation, ownership, follow & Saved privacy guards |
| Docker + GitHub Actions | Multi-stage standalone `Dockerfile`, optional Compose profiles & CI checks (`typegen`, `tsc`, `lint`, `vitest`) |

---

## Project Structure

```text
social-app/
├── .github/workflows/ci.yml   # GitHub Actions CI (typegen, tsc, lint, vitest)
├── .dockerignore              # Excludes node_modules, .next, .env, .git
├── Dockerfile                 # Multi-stage Next.js standalone production image (non-root)
├── docker-compose.yml         # Optional `local-db` (Postgres 16) & `prod` profiles
├── prisma.config.ts           # Prisma 7 CLI config (DIRECT_URL + seed command)
├── prisma/
│   ├── schema.prisma          # User, Account, Session, Post, Like, Bookmark, Comment, Follow
│   ├── seed.ts                # Idempotent demo data script
│   └── migrations/            # Applied SQL migrations
├── public/
│   ├── social-hub-logo.png    # Full Social Hub logo (auth pages & OpenGraph)
│   └── social-hub-icon.png    # Circular brand mark (sidebar & mobile header)
├── src/
│   ├── app/
│   │   ├── (auth)/            # Public /login & /register pages (star animation, tagline, footer)
│   │   ├── (app)/             # Protected shell (/, /explore, /search, /create, /p/[id], /u/[username], /settings/profile)
│   │   ├── api/               # Auth.js, /api/uploads/sign, /api/users/search, /api/posts, /api/posts/[id]/comments
│   │   ├── global-error.tsx   # Root-level crash boundary
│   │   ├── icon.png           # App favicon
│   │   ├── robots.ts          # Dynamic crawler rules (blocks private/API routes)
│   │   └── sitemap.ts         # Dynamic public sitemap
│   ├── components/            # layout/, auth/, profile/, posts/, comments/, shared/, ui/ (shadcn/ui)
│   ├── lib/                   # prisma, auth, auth.config, cloudinary, username, format-time, validations/, queries/, actions/
│   ├── types/next-auth.d.ts   # Session & JWT module augmentation
│   └── proxy.ts               # Next.js 16 route protection proxy
└── tests/                     # Vitest unit tests (24 passing)
```

---

## Local Setup

### 1. Install dependencies

```bash
npm install
```

*(Automatically runs `prisma generate` via `postinstall`.)*

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials *(keep values unquoted if you pass `--env-file .env` to `docker run`)*:

```env
# Neon PostgreSQL
DATABASE_URL=postgresql://...pooler...?sslmode=verify-full
DIRECT_URL=postgresql://...unpooled...?sslmode=verify-full

# Public app URL (used by robots.txt and sitemap.xml)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Auth.js (generate with: openssl rand -base64 32)
AUTH_SECRET=

# Optional OAuth providers (buttons show only when configured)
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
AUTH_GITHUB_ID=
AUTH_GITHUB_SECRET=

# Cloudinary (both cloud names must match exactly)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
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

### 4. Start the app

**Development mode (`npm run dev`):**

```bash
npm run dev
```

Open `http://localhost:3000` (if port `3000` is already busy on your machine, Next.js picks the next free port automatically, e.g. `3002`). Unauthenticated visitors are redirected to `/login`.

**Production Docker container:**

```bash
docker build -t socialhub-app .
docker run --rm --env-file .env -p 3000:3000 socialhub-app
```

> If port `3000` is already in use, map another host port such as `-p 3005:3000` and open `http://localhost:3005` (the container still listens on `3000` internally).

Or with Docker Compose:

```bash
docker compose --profile prod up --build
```

---

## Scripts & Verification

```bash
npm run dev          # Start Next.js dev server
npm run build        # Production build
npm run lint         # ESLint
npx next typegen     # Generate Next.js 16 route types
npx tsc --noEmit     # TypeScript type check
npx vitest run       # Run Vitest unit tests (24 passing)
npm run db:seed      # Re-run idempotent Prisma seed
```

All pushes and pull requests to `main` automatically run `next typegen`, `tsc --noEmit`, `eslint`, and `vitest run` via GitHub Actions.
