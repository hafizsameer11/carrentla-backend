# Rental Companion API

REST API for the Car Rental Companion app. Express + TypeScript + Prisma + MySQL, with S3/MinIO media storage and JWT auth.

## Setup

```bash
cd server
npm install
cp .env.example .env   # edit DATABASE_URL, JWT secrets, S3 creds
npm run prisma:generate
npm run prisma:migrate   # creates the schema in MySQL
npm run seed             # demo branch, vehicle, customer, admin, procedures, ad
npm run dev              # http://localhost:4000
```

Demo credentials after seeding:

- Customer: `james.mitchell@email.com` / `Password123!`
- Admin: `admin@rentalcompanion.app` / `Admin123!`

## Media storage (MinIO for local dev)

```bash
docker run -p 9000:9000 -p 9001:9001 \
  -e MINIO_ROOT_USER=minioadmin -e MINIO_ROOT_PASSWORD=minioadmin \
  minio/minio server /data --console-address ":9001"
```

Create a bucket named `rental-evidence` (or set `S3_BUCKET`).

## Endpoints

| Group | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/password/reset`, `/auth/admin/login` |
| Branches | `GET /branches`, `GET /branches/:id` |
| Bookings | `GET /bookings`, `GET /bookings/:reference` |
| Inspections | `POST /inspections`, `GET /inspections`, `GET /inspections/:id`, `POST /inspections/compare` (AI stub) |
| Media | `POST /media/presign` (S3 presigned PUT), `POST /media/confirm` |
| Accidents | `POST /accidents`, `GET /accidents` |
| Procedures | `GET /procedures/xml`, `GET /procedures`, `POST /procedures/submit`, `PUT /procedures/:procId` (admin) |
| Reports | `GET /reports/inspection/:id` |
| Ads | `GET /ads?placement=`, `POST /ads/event`, admin CRUD under `/ads` |
| Admin | `GET /admin/customers`, `GET /admin/customers/:id`, `GET /admin/stats` |

## Connecting the mobile app

Set `EXPO_PUBLIC_API_URL=http://<your-ip>:4000` in `rental-companion/.env`. When unset, the app runs fully offline with local persistence and bundled data.

## Deploying with Docker / Dokploy

The server ships with a production `Dockerfile` (multi-stage, Prisma-ready) and a `docker-entrypoint.sh` that **runs `prisma migrate deploy` automatically on every start**, then launches the API.

### Option A — Dockerfile app + managed database (recommended)

1. In Dokploy, create a **MySQL** database (note its connection string).
2. Create a new **Application** pointing at this repo with the build context set to `server/` (the `Dockerfile` is detected automatically).
3. Set the container port to **4000**.
4. Add the environment variables below.
5. Deploy. Migrations run on boot; hit `GET /health` to verify.

### Option B — Docker Compose (API + MySQL together)

Use the bundled `docker-compose.yml` as a Dokploy **Compose** app. It provisions MySQL, wires `DATABASE_URL`, and exposes the API on port 4000. Set the variables below (compose provides sensible defaults for local use only — override secrets in production).

### Required environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | `mysql://user:pass@host:3306/rental_companion` |
| `JWT_ACCESS_SECRET` | ✅ | Strong random string |
| `JWT_REFRESH_SECRET` | ✅ | Strong random string |
| `CORS_ORIGINS` | ⬜ | Comma-separated origins, or `*` (default) |
| `PORT` | ⬜ | Defaults to `4000` |
| `RUN_SEED` | ⬜ | Set to `true` on the **first** deploy only to load demo data (branch, admin, all 10 procedures, sample ad) |
| `S3_ENDPOINT` / `S3_BUCKET` / `S3_ACCESS_KEY` / `S3_SECRET_KEY` / `S3_PUBLIC_URL` | ⬜ | Enable cloud media uploads; leave blank to disable |
| `SMTP_URL` | ⬜ | OTP/reset emails; logs to console if unset |

### Build & run locally with Docker

```bash
cd server
docker build -t rental-api .
docker run -p 4000:4000 \
  -e DATABASE_URL="mysql://user:pass@host:3306/rental_companion" \
  -e JWT_ACCESS_SECRET="$(openssl rand -hex 32)" \
  -e JWT_REFRESH_SECRET="$(openssl rand -hex 32)" \
  -e RUN_SEED=true \
  rental-api
```

The container exposes a Docker `HEALTHCHECK` against `/health`, which Dokploy surfaces as the app's health status.
