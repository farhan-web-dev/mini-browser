# Small Web Browser

## Run

```sh
docker compose up -d mongo
npm install
npm run seed
npm run dev
```

The browser runs at `http://localhost:3000`; the NestJS API runs at
`http://localhost:4000/api`. The API uses `MONGODB_URI` (default
`mongodb://127.0.0.1:27017/mini_browser`) and the web client uses
`NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api`).
Backend environment values are loaded from `apps/api/.env`; copy
`apps/api/.env.example` as a starting point and replace the values as needed.

Build both applications with `npm run build`. Run `npm run seed` again to
upsert the same people and sites and preserve the seeded visits.
