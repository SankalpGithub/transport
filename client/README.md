# Transport Billing Client

Next.js web client for managing shops and transport transactions through the
Express API.

## Run locally

1. Start the API from the `server` directory with `pnpm dev`. It listens on
   `http://localhost:8000` in your local setup.
2. Start this client from the `client` directory with `pnpm dev`.
3. Open `http://localhost:3001`.

The client proxies `/api/*` requests to `http://localhost:8000/api/*`. To use a
different API address, set `BACKEND_URL` before starting Next.js.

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
