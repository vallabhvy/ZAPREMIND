# ZapRemind

**Location-aware smart shopping reminders** — add items to your list and get notified when you walk near a store that sells them.

ZapRemind is a monorepo with an **Expo (React Native) mobile app** and a **Fastify API backend**. It combines geofencing, Google Places, Supabase (PostGIS), and Expo push notifications so reminders fire at the right place and time — not on a fixed schedule.

---

## Features

- **Smart shopping lists** — create lists, add items with auto-detected categories (grocery, pharmacy, household, etc.)
- **Store discovery** — find nearby stores via Google Places and cache them with PostGIS geospatial queries
- **Geofence reminders** — background location tracking triggers notifications when you enter a store radius
- **Push notifications** — actionable reminders (“Bought it” / “Remind me later”) via Expo Push
- **Offline-ready background tasks** — SQLite cache for items and stores when the app is closed
- **User settings** — configurable radius, snooze defaults, quiet hours, and notification rate limits

---

## Architecture

```
zapremind/
├── apps/
│   ├── api/          # Fastify REST API + BullMQ geofence worker
│   └── mobile/       # Expo Router app (iOS & Android)
├── pnpm-workspace.yaml
└── .env.example      # Reference for all environment variables
```

| Layer | Tech |
|-------|------|
| Mobile | Expo 54, React Native, Expo Router, NativeWind, Zustand, SQLite |
| API | Fastify, TypeScript, Zod, BullMQ |
| Database | Supabase (PostgreSQL + PostGIS) |
| Cache / queues | Upstash Redis |
| Maps & places | Google Maps + Google Places API |
| Auth | Supabase Auth |

### How reminders work

1. The mobile app syncs your active list items and registers background geofences around nearby stores.
2. When you enter a geofence (or the server receives a location ping), the API checks PostGIS for stores in range.
3. Items are matched to store categories; duplicates are suppressed via a 24-hour notification log.
4. Expo push (or a local notification in background) reminds you with actionable buttons.

---

## Prerequisites

- **Node.js** 20+ and **pnpm** 9+
- **Supabase** project with PostGIS enabled ([schema](apps/api/supabase/schema.sql))
- **Google Cloud** project with Places API and Maps SDK keys
- **Upstash Redis** (optional locally; required for server-side BullMQ geofence worker)
- **Expo** account for push notifications (development build recommended for background location)

---

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/vallabhvy/ZAPREMIND.git
cd ZAPREMIND
pnpm install
```

### 2. Environment variables

Copy the example files and fill in your credentials:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env
```

| Variable | Where | Purpose |
|----------|-------|---------|
| `SUPABASE_URL`, `SUPABASE_*_KEY` | API | Database and auth |
| `GOOGLE_PLACES_API_KEY` | API | Store search and details |
| `UPSTASH_REDIS_*` | API | BullMQ job queue for geofence checks |
| `EXPO_ACCESS_TOKEN` | API | Sending push notifications |
| `JWT_SECRET` | API | Token signing |
| `EXPO_PUBLIC_SUPABASE_*` | Mobile | Client-side Supabase |
| `EXPO_PUBLIC_API_URL` | Mobile | API base URL (use your LAN IP for device testing) |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Mobile | Map tiles and markers |

> **Security:** Never commit `.env` files. They are ignored by git; only `.env.example` templates are tracked.

### 3. Database setup

Run the SQL in [`apps/api/supabase/schema.sql`](apps/api/supabase/schema.sql) in your Supabase SQL editor. It creates tables for users, lists, items, stores (with geography), notification logs, and RPC helpers like `stores_within_radius`.

### 4. Run the API

```bash
pnpm dev:api
```

The API listens on `http://localhost:3000` by default. Health check: `GET /health`.

### 5. Run the mobile app

```bash
pnpm dev:mobile
```

Scan the QR code with Expo Go, or use a development build for full background location support.

---

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev:api` | Start API with hot reload |
| `pnpm dev:mobile` | Start Expo dev server |
| `pnpm build:api` | Compile API to `apps/api/dist` |
| `pnpm typecheck` | Type-check API |
| `pnpm lint` | Lint API and mobile |

---

## API routes

| Prefix | Description |
|--------|-------------|
| `/auth` | Sign up, sign in, session |
| `/lists` | Shopping list CRUD |
| `/items` | List item CRUD and status updates |
| `/stores` | Nearby store search and caching |
| `/location` | Location pings for server-side geofence checks |
| `/notifications` | Push token registration and notification actions |

---

## Mobile app structure

```
apps/mobile/
├── app/              # Expo Router screens (tabs: list, map, profile)
├── components/       # UI components (AddItemSheet, ItemCard, etc.)
├── hooks/            # useGeofencing, useNotifications
├── tasks/            # Background TaskManager handlers
├── store/            # Zustand shopping state
└── lib/              # API client, Supabase, SQLite, category map
```

---

## Build for production

```bash
# API
pnpm build:api
pnpm --filter api start

# Mobile — use EAS Build or expo prebuild for store releases
cd apps/mobile && npx expo prebuild
```

---

## License

Private project — all rights reserved.

---

## Contributing

This repository is maintained by [vallabhvy](https://github.com/vallabhvy). Issues and pull requests are welcome.
