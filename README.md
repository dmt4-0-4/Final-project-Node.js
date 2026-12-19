# Healthcare Appointment API

[Website](https://final-project-node-js-2.onrender.com/)

[API](https://final-project-node-js-1-xipj.onrender.com/api-docs/)

Express 5, TypeScript, PostgreSQL (Prisma), MongoDB (Mongoose), JWT.

## Installation
Requires Node.js 22, PostgreSQL, and MongoDB (run locally via `docker compose up -d` or use a cloud-based instance).

```bash
cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:generate
npm run dev
```

## Admin:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=... npx tsx scripts/create-admin.ts
```

## Frontend:
```cd client && npm install && npm run dev```

## Environment Variables
| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `MONGO_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret key for signing (at least 32 characters) |
| `PORT` | Port (defaults to 3000) |
| `CORS_ORIGIN` | Comma-separated list of allowed frontend origins |
| `LOG_LEVEL` | Log level |
| `NODE_ENV` | `development`, `test`, or `production` |

## Commands
| Command | Action |
|---|---|
| `npm run dev` | Development |
| `npm test` | Tests and coverage |
| `npm run build` / `npm start` | Build and run |

## Documentation
- API: `/api-docs` (Swagger UI), health check: `/health`
- [Architecture and ER diagram](docs/architecture.md)
- [Database selection](docs/database.md)
- [Use of AI](AI_USAGE.md)
