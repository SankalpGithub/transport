# Transport Billing Client

Next.js web client for managing shops and transport transactions through the
Express API.

## Run locally

1. Start the API from the `server` directory with `pnpm dev`. It listens on
   `http://localhost:8000` in your local setup.
2. Start this client from the `client` directory with `pnpm dev`.
3. Open `http://localhost:3001`.

The client proxies `/api/*` requests to `http://localhost:8000/api/*`. Copy
`.env.example` to `.env.local` to configure the backend URL; change
`BACKEND_URL` there if your API runs at a different address.

## Docker on AWS EC2

The root `compose.yaml` runs PostgreSQL, the API, the client, and Nginx. Only
Nginx's port 80 is published; the database and application ports remain on the
private Docker network.

1. Copy `.env.example` to `.env` in the repository root and set a unique,
   strong `DB_PASSWORD`.
2. On the EC2 instance, allow inbound TCP port 80 in its security group. Do not
   expose ports 3001 or 5432.
3. From the repository root, start the stack:

   ```sh
   docker compose up -d --build
   ```

Open `http://<EC2-public-ip>/`. Follow logs with
`docker compose logs -f`; stop the stack with `docker compose down`. The named
PostgreSQL volume survives `docker compose down`; `docker compose down -v`
deletes that database data. The schema file is applied only when PostgreSQL
initializes an empty volume.

The client image is built with `BACKEND_URL=http://server:8000`, using the API's
Compose service name. The database password is passed to the containers at
runtime and is not copied into either image. Configure HTTPS and allow inbound
443 separately when a domain and TLS certificate are available.

## Available screens

- **Shops:** list, search, create, edit, and delete shops.
- **Vehicles:** list, search, create, edit, and delete vehicles.
- **Commodities:** list, search, create, edit, and delete commodities with a
  per-kilogram rate. Commodities already used by a transaction cannot be
  deleted.
- **Transactions:** list, search, create, edit, and delete transactions.
  Choose one or more commodities for each transaction and enter a permit number
  and quantity for each selection. Transaction lists show every registered
  commodity, using `0.00` where that transaction has no allocation.
- **Transaction PDFs:** download a one-page A4 portrait transport pass from a
  transaction row, or select an inclusive date range to download all matching
  invoices as one multi-page PDF. Enter quantities as `quintals.kg` (for
  example, `20.50` means 20 quintals and 50 kg). The total includes AAY and PHH
  wheat and rice quantities plus sugar; permit numbers are references. PDFs
  show quintals and kilograms separately; unavailable pass fields remain blank.
- **Monthly transport bills:** download an Excel workbook for a selected month.
  Transactions are grouped by vehicle, sorted by date, and split into phase
  sections of at most 20 entries. Enter the actual monthly R values before
  downloading to populate the workbook reconciliation rows; blank R values
  leave their differences blank.

Shops, vehicles, commodities, and transactions are stored in PostgreSQL.
Vehicles and commodities are managed through the `/api/vehicles` and
`/api/commodities` CRUD endpoints.

## Database update

For an existing database, apply any unapplied SQL migrations in
`server/src/database/migrations/` in numeric order. Migration 003 enables
decimal quantities, migration 004 includes sugar in the generated total,
migration 005 creates and links vehicles, and migration 006 creates the
commodity catalog and migrates existing transaction allocations.

## Checks

Run `pnpm lint` and `pnpm build` from this directory.
