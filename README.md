# Demo Showcase

One launcher. Fixed URLs. One Firefox window.

## URLs

- Control: `http://127.0.0.1:4180`
- PetNest: `http://127.0.0.1:5174`
- Chocolate Craft House: `http://localhost:5175`
- English4U: `http://localhost:5176`
- Sea Battle: `http://localhost:4173`
- Tetris: `http://localhost:4174`

## Commands

- `npm run prepare`
- `npm run dev`
- `npm run restart`
- `npm run start`
- `npm run status`
- `npm run stop`
- `npm run force-stop`
- `npm run open`

## Easy Sign-In

- Start from the control page: `http://127.0.0.1:4180`
- Use `Open + sign in` under `Demo Accounts`
- The button navigates the existing project tab, fills the login form, and submits automatically
- `Copy creds` keeps the credentials one click away if you want to type manually

## One-time data prep

### PetNest

From `/Users/parents/Developer/PetNest`:

- `npm run prisma:generate`
- `npm run db:migrate`
- `npm run db:seed`

### English4U

Import:

- `/Users/parents/Developer/Project English4U/english4u-backend/db/schema.sql`
- optional richer content: `/Users/parents/Developer/Project English4U/english4u-backend/db/english4u_database_export.sql`

### Chocolate Craft House

From `/Users/parents/Developer/Project Chocolate Craft House/chocolate_backend/server`:

- `node scripts/seed-demo.mjs`

Demo logins created by the Chocolate seed:

- admin: `admin@chocolate.local` / `Admin1234`
- customer: `customer@chocolate.local` / `Customer1234`

## Notes

- Preflight blocks if required ports are busy.
- Preflight blocks if local MySQL on `127.0.0.1:3306` is down.
- Sea Battle and Tetris run as built previews, not dev servers.
