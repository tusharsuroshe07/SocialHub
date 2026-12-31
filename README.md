<div align="center">
  <img src="public/social-hub-logo.png" alt="Social Hub" width="180" />
  <h1>Social Hub</h1>
  <p><strong>Lets Connect People - Your world, your people, your moments</strong></p>
  <p>Instagram-style visual social media app built with Next.js 16, TypeScript, Neon PostgreSQL (Prisma 7), Auth.js v5, Cloudinary, Zod, and Docker</p>
</div>

---

## What's Included

**Social Hub** comes ready to run with everything needed for a modern full-stack visual social app: serverless PostgreSQL on **Neon** via **Prisma 7** (plus an optional offline Docker Postgres profile), **Auth.js v5** authentication with Next.js 16 `proxy.ts` protection, direct signed **Cloudinary** photo/video uploads with `f_auto,q_auto` optimization and orphan cleanup, **Time-Capsule Posts** (server-redacted until unlock), live **Following feed refresh**, **Followers/Following modals**, **double-tap to like**, **copy link**, **edit caption**, **live in-app notification badge**, a public **`/api/health`** check, shared **Zod** validation with **React Hook Form**, **51 Vitest unit tests**, **GitHub Actions CI**, **Docker** multi-stage packaging, loading skeletons, error boundaries, and dynamic SEO routes.

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Architectural Identity](#architectural-identity)
- [The Pragmatic Principle](#the-pragmatic-principle)
- [Design Decisions](#design-decisions)
- [Data Model & Invariants](#data-model--invariants)
- [Layer Communication Rules](#layer-communication-rules)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [User Flow & Routes](#user-flow--routes)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Testing, Scripts & CI](#testing-scripts--ci)
- [Contributing](#contributing)
- [License](#license)

---

## Architecture Overview

Social Hub follows a **server-first Next.js App Router architecture** designed to stay simple, strongly typed, and easy to reason about from database to UI:

- **Reads** happen directly inside **Server Components** using typed Prisma query modules (`src/lib/queries/`) — zero unnecessary client fetch waterfalls.
- **Mutations** run through **Server Actions** (`src/lib/actions/`) backed by shared **Zod** schemas and returning a uniform `ActionResult<T>`.
- **Route Handlers** (`src/app/api/`) exist strictly where standard HTTP endpoints are required: Auth.js, Cloudinary signing/discarding, cursor-paginated "Load more" reads, and live user search.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                             │
│  React Hook Form + Zod   │   Optimistic UI   │   Direct Cloudinary   │
│  (instant field errors)  │  (Like/Save/Follow)│  photo/video upload  │
└────────────┬─────────────┴─────────┬─────────┴───────────┬───────────┘
             │                       │                     │
             ▼                       ▼                     ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  NEXT.JS 16 APP ROUTER (Server)                      │
│  src/proxy.ts (Auth guard)  │  Server Components  │  Server Actions  │
│  API Route Handlers         │  src/lib/queries/   │  src/lib/actions/│
└─────────────────────────────┴──────────┬──────────┴──────────────────┘
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
     ┌──────────────────────────┐               ┌──────────────────────────┐
     │  Neon PostgreSQL         │               │  Cloudinary              │
     │  Prisma 7 + adapter-pg   │               │  Signed upload & cleanup │
     │  (pooled + direct URLs)  │               │  (images & videos)       │
     └──────────────────────────┘               └──────────────────────────┘
```

### The Core Philosophy

1. **Every layer has one clear job** — UI renders, Zod validates, Actions authorize and mutate, Queries read safely.
2. **Never trust the client** — auth (`requireUser()`), ownership (`authorId === user.id`), privacy (`viewerId === profileUserId`), and Cloudinary URL origin are always re-checked on the server.
3. **Keep it lean** — avoid Redis, queues, or microservices until real traffic justifies them.

---

## Architectural Identity

Every architectural choice in Social Hub is deliberate and tuned for a focused, Instagram-style visual product.

### What This Project Is Not

- Not a Facebook-style hybrid (no text-only status posts, wall feeds, friend requests, or multi-emoji reactions)
- Not a micro-services or Clean-Architecture-with-6-abstraction-layers template
- Not a client-SPA fetching everything via REST on mount

### The Decisions That Define This Project

| Decision | Typical Approach | Social Hub Does | Why |
| --- | --- | --- | --- |
| Post content rule | Text-only or mixed posts | **Media (`IMAGE \| VIDEO`) required**, caption optional | Pure Instagram UX; sharpens Cloudinary & grid design |
| Data fetching | `useEffect` + REST APIs | **Server Components** call `src/lib/queries/` directly | Zero client waterfall, smaller JS bundle, instant SSR |
| Form mutations | Custom REST `POST` routes | **Server Actions** returning `ActionResult<T>` | End-to-end typing and clean inline form error mapping |
| Validation | Separate client/server rules | **Shared Zod schemas** in `src/lib/validations/` | Single source of truth for React Hook Form + Server Actions |
| Media uploads | Proxy files through Next.js API | **Direct signed upload** straight to Cloudinary | Avoids serverless payload size limits for 25 MB videos |
| Pagination | `OFFSET / LIMIT` | **Keyset cursor pagination** `(createdAt, id)` | Prevents skipped or duplicate posts on live feeds |
| Session strategy | DB sessions with Credentials | **JWT strategy** + Prisma Adapter (`auth.config.ts` split) | Works with Credentials + optional OAuth + Next.js 16 `proxy.ts` |
| Private bookmarks | Query flag on user profile | **Server-enforced `viewerId === profileUserId`** | Prevents leaking another user's Saved posts |
| Database setup | Single Postgres URL | **Neon pooled `DATABASE_URL` + direct `DIRECT_URL`** | Safe serverless pooling at runtime, reliable CLI migrations |

---

## The Pragmatic Principle

Social Hub follows a straightforward rule: **optimize for the common path, and handle rare cases with explicit, documented guards.**

| Concern | Common Path (Optimized) | Explicit Exception / Guard |
| --- | --- | --- |
| Auth checks | `src/proxy.ts` redirects unauthenticated requests to `/login` | `requireUser()` also re-reads PostgreSQL so deleted users trigger `/login?error=SessionExpired` instead of redirecting forever |
| Cloudinary URLs | Direct signed uploads from `MediaUploader` | Server re-validates exact HTTPS origin, cloud name, **and** `/image/upload/` vs `/video/upload/` path |
| Temp uploads | Browser replaces or removes an image before saving | `POST /api/uploads/discard` deletes unsubmitted assets only if unreferenced in Neon |
| Docker `.env` values | Unquoted env vars in `.env` | Helpers strip accidental wrapping quotes so `docker run --env-file .env` never breaks Auth.js or Prisma |
| OAuth linking | Optional Google/GitHub buttons (env-gated) | `allowDangerousEmailAccountLinking` stays **off**; new OAuth users receive a unique auto-generated `@username` |
| Error handling | `ActionResult<T>` returns friendly errors | Prisma `P2002` / `P2025` race codes map cleanly to field errors or idempotent states |

### Signals to Revisit

| Signal | Threshold | Next Step |
| --- | --- | --- |
| Repeated query logic across pages | > 3 call sites | Consolidate inside `src/lib/queries/` |
| Direct `prisma` calls inside components | > 0 | Move into `src/lib/queries/` or `src/lib/actions/` |
| Unauthenticated reads needed | Product change (public SEO) | Make `viewerId` nullable across feed/profile queries and expand `sitemap.ts` |
| Real-time features (DMs, live notifications) | v2 scope | Introduce a managed pub/sub service (e.g., Pusher or Ably) |

---

## Design Decisions

### Why Shared Zod Schemas (`src/lib/validations/`)

Validating only on the client is unsafe; duplicating rules on client and server causes drift. Social Hub defines each schema once (`auth`, `profile`, `post`, `comment`, `upload`) and reuses it in:

1. **React Hook Form** (`zodResolver`) for instant inline feedback
2. **Server Actions / Route Handlers** as the authoritative security boundary

`zodFieldErrors()` in `src/lib/action-result.ts` maps server-side Zod issues directly back into React Hook Form's `setError()`.

### Why `ActionResult<T>` Instead of Throwing Errors

Next.js strips thrown error messages in production to avoid leaking internals. Returning:

```typescript
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
```

keeps error handling explicit, type-safe, and friendly for expected cases (duplicate username, caption-only post, wrong password, self-follow).

### Why Direct Signed Cloudinary Uploads + Discard Cleanup

Routing 25 MB videos through a Next.js API route wastes server bandwidth and hits serverless body-size limits. Instead:

1. Client checks MIME type and size (`3 MB` avatars, `5 MB` post images, `25 MB` MP4/WebM videos).
2. Client calls authenticated `POST /api/uploads/sign` for a short-lived signature (`socialhub/avatars` or `socialhub/posts`; video avatars rejected).
3. Browser uploads straight to Cloudinary's REST API.
4. If the user replaces or removes that unsubmitted file, `POST /api/uploads/discard` deletes it only if it lives in `socialhub/*` and is **not** referenced by any live post or avatar.

### Why Prisma 7 Splits `DATABASE_URL` and `DIRECT_URL`

- **`DATABASE_URL`** (Neon `-pooler` host) is used at runtime in `src/lib/prisma.ts` via `@prisma/adapter-pg` for safe pooled connections.
- **`DIRECT_URL`** (Neon unpooled host) is used by `prisma.config.ts` strictly for CLI migrations (`prisma migrate dev`), avoiding PgBouncer issues during schema changes.

### Why Auth.js Config Is Split (`auth.config.ts` vs `auth.ts`)

- **`src/lib/auth.config.ts`** holds proxy-safe callbacks (`authorized`, `jwt`, `session`) with **no Prisma imports**, so `src/proxy.ts` stays lightweight.
- **`src/lib/auth.ts`** layers on `PrismaAdapter`, `Credentials` (`bcryptjs`), env-gated Google/GitHub OAuth, unique `@username` slug generation, and `requireUser()`.
- Inside Docker (`HOSTNAME=0.0.0.0`), `getPublicOrigin()` reads `AUTH_URL` / `X-Forwarded-Host` / `Host` so redirects never leak `http://0.0.0.0:3000`.

### Why Keyset Cursor Pagination

Social feeds change while you scroll. With `OFFSET`, a new post shifts rows and causes duplicates. Encoding `(createdAt, id)` as a cursor guarantees every page picks up cleanly where the previous one ended (`10` posts on Home, `18` tiles on grids, `20` comments on `/p/[id]`).

---

## Data Model & Invariants

All relations use `onDelete: Cascade` so removing a user or post cleans up dependent rows automatically.

| Model | Key Fields & Constraints | Invariant |
| --- | --- | --- |
| `User` | `username @unique`, `email @unique`, `passwordHash?`, `image?`, `imagePublicId?`, `bio` (`VarChar(150)`) | `username` matches `^[a-z0-9_]{3,24}$` (stored lowercase) |
| `Account` / `Session` / `VerificationToken` | Standard Auth.js Prisma Adapter tables | Ready for optional Google/GitHub OAuth |
| `Post` | `mediaUrl`, `mediaPublicId`, `mediaType` (`IMAGE \| VIDEO`), `caption?` (`VarChar(2200)`), `unlockAt?` | **Media required**; URL must match cloud name + media type; locked Time Capsules redact `mediaUrl`/`caption` on the server for non-owners |
| `Like` | Composite PK `(userId, postId)` | One like per user per post |
| `Bookmark` | Composite PK `(userId, postId)`, indexed `(userId, createdAt DESC)` | Strictly **private** to the owner |
| `Comment` | `content` (`VarChar(500)`), indexed `(postId, createdAt ASC)` | Trimmed 1–500 chars; author-only delete |
| `Follow` | Composite PK `(followerId, followingId)`, indexed `(followingId)` | Self-follow rejected on the server |
| `Notification` | `recipientId`, `actorId`, `type` (`LIKE \| COMMENT \| FOLLOW`), `postId?`, `commentId?`, `readAt?` | Skips self-actions; deduplicates `LIKE`/`FOLLOW`; recipient-only mark read |

> **Privacy rule:** Public/feed queries in `src/lib/queries/` never select `passwordHash` or `email`.

---

## Layer Communication Rules

| Layer | Responsibility | Can Import From |
| --- | --- | --- |
| `src/app/` (Pages & Layouts) | Routing, auth checks (`requireUser`), loading/error states | `components/`, `lib/queries/`, `lib/auth` |
| `src/app/api/` | HTTP endpoints (Auth.js, Cloudinary sign/discard, pagination, search) | `lib/auth`, `lib/queries/`, `lib/cloudinary`, `lib/validations/` |
| `src/components/` | UI, React Hook Form, optimistic interactions | `lib/actions/`, `lib/validations/`, `types/`, `ui/` |
| `src/lib/actions/` | Auth check → Zod parse → Prisma mutation → Cloudinary cleanup → `revalidatePath` | `lib/auth`, `lib/prisma`, `lib/cloudinary`, `lib/validations/` |
| `src/lib/queries/` | Read-only typed Prisma queries & cursor pagination | `lib/prisma` |
| `src/lib/validations/` | Pure Zod schemas & URL validators | `lib/username` (no DB or React imports) |

### Example Flow — Publishing a Photo or Video

```text
1. Client (PostComposer + MediaUploader)
   └── checks MIME type & size (5 MB image / 25 MB video)
   └── POST /api/uploads/sign  →  receives short-lived Cloudinary signature
   └── uploads file directly to Cloudinary  →  receives secure_url + public_id

2. Submit (createPost Server Action)
   └── requireUser() verifies active session & DB user
   └── createPostSchema(cloudName) validates caption + URL + mediaType match
   └── prisma.post.create() persists row to Neon PostgreSQL
   └── revalidatePath("/", "/explore", "/u/[username]")

3. Redirect
   └── new post appears immediately at the top of Home & Explore
```

---

## Project Structure

```text
social-app/
├── .github/workflows/ci.yml   # GitHub Actions CI (typegen, tsc, lint, vitest)
├── .dockerignore              # Excludes node_modules, .next, .env, .git
├── Dockerfile                 # Multi-stage Next.js standalone image (non-root user)
├── docker-compose.yml         # Optional `local-db` (Postgres 16) & `prod` profiles
├── prisma.config.ts           # Prisma 7 CLI config (DIRECT_URL + seed command)
├── vitest.config.mts          # Vitest configuration (ESM native)
├── next.config.ts             # standalone output, Cloudinary remotePatterns, bottom-right dev badge
│
├── prisma/
│   ├── schema.prisma          # Database schema & indexes
│   ├── seed.ts                # Idempotent demo data script (4 users, 6 posts, follows, likes, bookmarks, comments)
│   └── migrations/            # Applied SQL migrations
│
├── public/
│   ├── social-hub-logo.png    # Full Social Hub logo (auth pages, error page, OpenGraph)
│   └── social-hub-icon.png    # Circular brand icon (sidebar & mobile header)
│
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root Geist font, ThemeProvider, Toaster, metadataBase
│   │   ├── globals.css        # Tailwind v4 imports & light/dark theme tokens
│   │   ├── global-error.tsx   # Root-level crash boundary
│   │   ├── icon.png           # App favicon
│   │   ├── robots.ts          # Dynamic crawler rules (blocks private & API routes)
│   │   ├── sitemap.ts         # Dynamic sitemap for public auth pages
│   │   ├── (auth)/            # Public /login & /register (logo, tagline, star animation, footer)
│   │   ├── (app)/             # Protected shell (/, /explore, /search, /notifications, /create, /p/[id], /u/[username], /settings/profile)
│   │   └── api/               # Auth.js, /api/health, /api/notifications*, /api/uploads/*, /api/users/*, /api/posts*
│   ├── components/
│   │   ├── auth/              # LoginForm, RegisterForm, OAuthButtons, ShootingStars, starfield-login.module.css
│   │   ├── comments/          # CommentForm, CommentList, DeleteCommentButton
│   │   ├── layout/            # AppSidebar, MobileHeader, MobileBottomNav, SuggestedRail, ThemeToggle, UnreadNotificationsProvider
│   │   ├── notifications/     # NotificationsClient (activity feed, mark read, Load more)
│   │   ├── posts/             # PostCard, PostGrid, PostComposer, PostDetailClient, FeedList, LikeButton, usePostLike, DoubleTapHeartFrame, CopyLinkButton, EditCaptionButton, TimeCapsuleCard, TimeCapsuleCountdown, BookmarkButton, DeletePostButton
│   │   ├── profile/           # ProfileHeader, ProfileGridTabs, ConnectionsDialog, EditProfileForm, FollowButton, SearchUsersClient
│   │   ├── shared/            # BrandLogo, MediaUploader, UserAvatar, EmptyState, ErrorState
│   │   └── ui/                # 14 shadcn/ui primitives (Tailwind v4 + Base UI)
│   ├── lib/
│   │   ├── actions/           # auth, profile, follow, posts, likes, bookmarks, comments, notifications
│   │   ├── queries/           # users, posts, comments, notifications
│   │   ├── validations/       # auth, profile, post, comment, upload, cloudinary
│   │   ├── action-result.ts   # ActionResult<T>, ok, fail, zodFieldErrors
│   │   ├── auth.config.ts     # Proxy-safe Auth.js config & public origin helper
│   │   ├── auth-providers.ts  # Env-gated OAuth provider flags
│   │   ├── auth.ts            # Full Auth.js setup, adapter override, React cache() requireUser()
│   │   ├── cloudinary.ts      # SDK config, upload signing, best-effort destroy
│   │   ├── cloudinary-url.ts  # f_auto,q_auto resize & video frame-0 poster URL helpers
│   │   ├── format-time.ts     # Compact Instagram-style timestamps
│   │   ├── notifications.ts   # Best-effort createNotification / removeNotification helpers
│   │   ├── prisma.ts          # Singleton Prisma 7 client (@prisma/adapter-pg)
│   │   ├── time-capsule.ts    # Lock status & countdown formatting helpers
│   │   └── username.ts        # Username regex & collision-safe slug builder
│   ├── types/next-auth.d.ts   # Session & JWT module augmentation (id, username)
│   └── proxy.ts               # Next.js 16 route protection proxy
│
└── tests/                     # 11 Vitest suites (51 passing tests)
```

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22`
- **Neon PostgreSQL** account *(or Docker for optional offline local Postgres)*
- **Cloudinary** account (free tier works)
- **Docker** *(optional, for running the production container image)*

### 1. Clone & Install

```bash
git clone https://github.com/tusharsuroshe07/SocialHub.git
cd SocialHub
npm install
```

*(`npm install` runs `prisma generate` automatically via `postinstall`.)*

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials *(keep values **unquoted** when using `docker run --env-file .env`)*:

```env
# Neon PostgreSQL
DATABASE_URL=postgresql://...pooler...?sslmode=verify-full
DIRECT_URL=postgresql://...unpooled...?sslmode=verify-full

# Public app URL (used by metadataBase, robots.txt, and sitemap.xml)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Auth.js (generate with: openssl rand -base64 32)
AUTH_SECRET=

# Optional OAuth providers (buttons appear only when configured)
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

> **Security:** `.env` is gitignored — never commit real credentials.

### 3. Run Migrations & Seed Demo Data

```bash
npx prisma migrate dev
npm run db:seed
```

*(Optional offline PostgreSQL via Docker: `docker compose --profile local-db up -d db`.)*

**Seeded demo account:**
- Email: `maya@pulse.demo`
- Password: `Password123!`

### 4. Start the Application

**Development server (recommended while editing code):**

```bash
npm run dev
```

Open **`http://localhost:3000`** *(unauthenticated visitors redirect to `/login`)*. If port `3000` is busy on your machine, Next.js automatically picks the next free port.

**Production Docker container:**

```bash
docker build -t socialhub-app .
docker run -d --name socialhub-app --env-file .env -p 3000:3000 socialhub-app
```

> **Note:** Running without `--rm` keeps `socialhub-app` listed in Docker Desktop after you stop it (if you pass `--rm`, Docker automatically deletes the container as soon as it stops).
>
> - Start / stop anytime: `docker start socialhub-app` / `docker stop socialhub-app`
> - Rebuild after code changes (Docker images don't auto-reload):
>   ```bash
>   docker rm -f socialhub-app
>   docker build -t socialhub-app .
>   docker run -d --name socialhub-app --env-file .env -p 3000:3000 socialhub-app
>   ```
> - Or with Compose: `docker compose --profile prod up --build` *(if port `3000` is occupied, map another host port such as `-p 3005:3000`)*.

---

## User Flow & Routes

### Page Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/login` | Public | Email/password login + optional OAuth, shooting-stars & button-shine animations, honors safe `?callbackUrl=` |
| `/register` | Public | Sign up with Zod validation, auto sign-in (`force-dynamic` for runtime OAuth env vars) |
| `/` | Protected | Home **Following** feed (`10`/page), **Refresh** button, `"New posts available"` pill & **Suggested for you** rail |
| `/explore` | Protected | 3-column square discovery grid (`18`/page) with video badges & hover counts |
| `/search` | Protected | Debounced user search with inline optimistic Follow/Following buttons |
| `/notifications` | Protected | Activity feed for likes, comments, and new followers with mark-read & Load more |
| `/create` | Protected | Media-first post composer (required photo/video, optional caption & **Time Capsule** unlock date) |
| `/p/[id]` | Protected | Split-view post detail page with scrollable comments, Like/Bookmark, Copy link, Edit caption & author delete |
| `/u/[username]` | Protected | Profile header (clickable **Followers/Following** modals) + **Posts** & owner-only **Saved** grids |
| `/settings/profile` | Protected | Edit display name, `@username`, bio, upload/replace/remove avatar |
| `/robots.txt` & `/sitemap.xml` | Public | Dynamic SEO metadata routes |

### API Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | `GET` / `POST` | Auth.js v5 session & OAuth handlers |
| `/api/health` | `GET` | Public health check verifying Neon `SELECT 1` (`200` / `503`) |
| `/api/notifications` | `GET` | Cursor-paginated activity feed for the signed-in user |
| `/api/notifications/unread-count` | `GET` | Unread notification count for the navigation Bell badge |
| `/api/uploads/sign` | `POST` | Issues short-lived Cloudinary upload signature (blocks video avatars) |
| `/api/uploads/discard` | `POST` | Deletes unreferenced temp Cloudinary uploads inside `socialhub/*` |
| `/api/users/search` | `GET` | Live case-insensitive user search (`?q=...`, max 20) |
| `/api/users/[id]/connections` | `GET` | Cursor-paginated `followers` / `following` lists (`limit=20`, max 30) |
| `/api/posts` | `GET` | Cursor-paginated reads (`scope=following\|explore\|user\|saved`) |
| `/api/posts/[id]/comments` | `GET` | Ascending cursor-paginated comments (`limit=20`) |

---

## Key Features

### Authentication & Security
- Credentials sign-up/sign-in with `bcryptjs` (cost 10) + optional Google/GitHub OAuth (safe `OAuthAccountNotLinked` default)
- Safe relative-only `?callbackUrl=` redirect after login (prevents open redirects)
- `requireUser()` breaks stale-JWT redirect loops cleanly via `/login?error=SessionExpired`
- Server-side ownership checks on post & comment deletes; server-enforced self-follow block
- Plain escaped React text rendering (`whitespace-pre-wrap break-words`) — no raw HTML injection

### Visual Media & Feeds
- Media-required posts (`IMAGE` up to `5 MB`, `MP4/WebM` up to `25 MB`; avatars image-only up to `3 MB`)
- Direct signed Cloudinary uploads with automatic discard cleanup on replace/remove
- Optimized delivery via `cloudinary-url.ts` (`f_auto,q_auto` resized images + frame-0 `.jpg` video posters in grids) and eager `fetchPriority="high"` loading on the top feed photo
- **Time-Capsule Posts:** optionally lock a photo or video until a future date (`1 min`–`1 year`); server redacts `mediaUrl` and `caption` for non-owners until `unlockAt` passes, showing a live countdown teaser that refreshes automatically on unlock
- Single-query relational **Home Following feed** (`AND`/`OR` Prisma filter, no separate `follow.findMany()` round trip) with manual **Refresh** button, 30s/focus polling, sticky **"New posts available"** pill, and duplicate-safe cursor pagination
- Request-scoped `requireUser()` memoization via React `cache()` (halves auth DB lookups per page load)
- 3-column `/explore` grid, 3-column profile grids, and `key`-based state resets on soft navigation/refresh

### Engagement & Privacy
- Optimistic **Like**, **Double-tap photo to like** (heart burst animation; like-only), **Copy link**, **Bookmark/Save**, and **Follow** toggles with rollback & `sonner` error toasts
- **Edit caption** modal for post owners (server-side ownership check, live `2,200`-char counter, blank clears to `null`)
- **Followers / Following modal** on `/u/[username]` with lazy cursor pagination and inline Follow buttons
- Race-safe `P2002` / `P2025` handling on rapid double-clicks
- Split desktop `/p/[id]` post view with paginated **Comments CRUD**
- **Live in-app Notifications:** shared `UnreadNotificationsProvider` polls `/api/notifications/unread-count` every 30s (visible tab only) and on window focus so sidebar & mobile Bell badges (`9+` cap) stay current without refreshing
- Private **Saved** tab visible and queried strictly for the profile owner

### UI/UX & Resilience
- Custom borderless **Social Hub** logo, circular sidebar/mobile mark, favicon (`src/app/icon.png`), and OpenGraph metadata
- Responsive Instagram shell (desktop slim sidebar + mobile top bar & bottom tabs) with dark/light mode
- Route-level `loading.tsx` skeletons, `error.tsx`, root `global-error.tsx`, and empty states
- Login shooting-stars background, input placeholder focus fade, and button-shine animation *(credits: [Uiverse.io / John-CFO](https://uiverse.io/John-CFO/spicy-horse-10), MIT License; respects `prefers-reduced-motion`)*

---

## Tech Stack

| Category | Technologies |
| --- | --- |
| **Framework** | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5` |
| **Styling & UI** | Tailwind CSS v4, `shadcn/ui` (Base UI), `lucide-react`, `next-themes`, `sonner` |
| **Database & ORM** | Neon PostgreSQL, Prisma ORM `7.10.1`, `@prisma/adapter-pg`, `pg` |
| **Auth** | Auth.js v5 (`next-auth@beta`), `@auth/prisma-adapter`, `bcryptjs` |
| **Media** | Cloudinary (direct signed uploads + cleanup SDK) |
| **Forms & Validation** | Zod, React Hook Form, `@hookform/resolvers` |
| **Testing & Quality** | Vitest `5`, ESLint `10`, TypeScript `tsc --noEmit` |
| **DevOps** | Docker (multi-stage standalone image), Docker Compose, GitHub Actions |

---

## Testing, Scripts & CI

### NPM & CLI Commands

```bash
npm run dev          # Start Next.js dev server
npm run build        # Production build (zero warnings)
npm run start        # Start production build locally
npm run lint         # Run ESLint
npx next typegen     # Generate Next.js 16 route types
npx tsc --noEmit     # TypeScript strict type check
npx vitest run       # Run all 51 unit tests
npm run db:seed      # Re-run idempotent Prisma seed
```

### Unit Test Suites (`tests/`)

- `validations.test.ts` — auth normalization, media-required posts, Cloudinary URL & media-type match, comment caps, avatar rules (13 tests)
- `username.test.ts` — slug sanitization, length padding & suffix truncation (3 tests)
- `follow-guard.test.ts` — self-follow block, missing user check, duplicate username `P2002` mapping (3 tests)
- `post-ownership.test.ts` — caption-only rejection, non-owner delete/edit blocks, owned video cleanup, trimmed caption update & blank-to-`null` clear (6 tests)
- `saved-privacy.test.ts` — prevents querying another user's private bookmarks (2 tests)
- `upload-discard.test.ts` — rejects non-`socialhub/*` paths and assets still referenced in Neon (3 tests)
- `notifications.test.ts` — skips self-notifications, deduplicates `LIKE`/`FOLLOW`, enforces recipient-only mark read & scoped mark-all-read (5 tests)
- `connections.test.ts` — enforces field privacy, maps `isFollowing`/`isSelf`, and paginates followers/following via composite cursor (3 tests)
- `time-capsule.test.ts` — lock/countdown helpers, `unlockAt` range validation, server-side media/caption redaction, owner preview, unlock reveal, and locked like/comment guards (8 tests)
- `cloudinary-url.test.ts` — `f_auto,q_auto` feed/grid transforms, no-duplicate guard, frame-0 `.jpg` video posters, and safe fallback on non-Cloudinary URLs (4 tests)
- `following-feed.test.ts` — verifies single-query relational `AND`/`OR` feed filtering without calling `follow.findMany()` (1 test)

### GitHub Actions CI

Every push and pull request to `main` runs `.github/workflows/ci.yml`:

1. `npm ci` (with placeholder DB URLs so `prisma generate` runs safely without exposing secrets)
2. `npx next typegen`
3. `npx tsc --noEmit`
4. `npm run lint`
5. `npx vitest run`

---

## Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Make your changes and run `npx tsc --noEmit`, `npm run lint`, and `npx vitest run`
4. Commit with a short, clear message (`git commit -m "feat: describe what changed"`)
5. Push your branch (`git push origin feature/your-feature`) and open a Pull Request

---

## License

This project is licensed under the terms in the [LICENSE](LICENSE) file.

---

<div align="center">
  <sub>Built with care — Social Hub</sub>
</div>
