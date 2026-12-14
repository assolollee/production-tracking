# JEFADANE Production Tracking

A mobile-first production tracking MVP built with React, Express (MVC modules), and PostgreSQL.

## Requirements

- Node.js 20+
- Docker Desktop (or a local PostgreSQL 15+ server)

## Run locally

1. Start PostgreSQL and initialize its schema and sample data:

   ```sh
   docker compose up -d
   ```

2. Configure the API secret:

   ```sh
   copy server\.env.example server\.env
   ```

   Replace `USERNAME` and `PASSWORD` in `DATABASE_URL` with the actual database credentials, and set `JWT_SECRET` to a random secret of at least 24 characters. The hostname `postgres` works when the API runs on the same Docker network as the PostgreSQL service; for a host-run Node process, use the mapped host and port instead.

3. Install dependencies and start the API and web app:

   ```sh
   npm install
   npm run dev
   ```

4. Open `http://localhost:5173`.

Development logins:

- Admin: **admin / Admin123!** (no shift assignment or shift selection required)
- Operator: **operator / Operator123!** (can choose any active shift at login; the account records the most recently used shift)
- Test operator: **Oprator2 / Oprator2123!** (sample transaction included)

The seed data includes three shifts, a sample production card, two routing steps, two machines, and sample transactions for both operators.

The API listens on port `4000`. Copy `server/.env.example` to `server/.env` to override database, JWT, or port settings. The database is initialized only when its Docker volume is first created.

For an existing PostgreSQL database, apply `server/database/schema.sql` and then `server/database/seed.sql` with `psql` using that database's connection details. The schema script adds operator shift assignments and allows admin-created transactions without a shift.

## AX production route

After scanning a production-card QR, select **Get Data dari AX**. The API requests the configured `AX_PRODUCTION_ROUTE_URL` with the first QR segment as the `productionId` query parameter (change the parameter name with `AX_PRODUCTION_ID_PARAM`). AX must return JSON containing the production header and a non-empty route array. The response may use these labels or their camelCase equivalents:

```json
{
  "Production ID": "P.012026.000002",
  "No. DO / Job": "RTR.2025.DEC.122",
  "Motif": "NM 0691",
  "Warna": "Bw",
  "Buyer": "LL",
  "Konstruksi": "30 RY x 30 RY 84 x 50 62\"",
  "Order Qty": 2500,
  "Production Route": [
    {
      "Operation Number": "OP-01",
      "Resource groupID": "CALENDER",
      "Mesin ID": "CAL-001"
    }
  ]
}
```

Successful responses are upserted into PostgreSQL with their route. A route's resource group must match the scanned machine group; if AX provides a machine ID, it must also match the scanned machine. Configure the AX URL server-side; do not put AX credentials in the client.

### SQL Server query configuration

Administrators can configure a SQL Server connection and production-route query from **Konfigurasi AX** in the application. The connection uses SQL Server Authentication. When **Gunakan SQL Server saat Get Data dari AX** is enabled, Get Data executes the saved query with the scanned Production ID bound as `@productionId`. SQL Server errors are returned to the user; the application does not silently fall back to the HTTP AX endpoint. When this option is disabled, the HTTP endpoint above remains in use.

The configured query must be a single read-only `SELECT` or `WITH` statement, use `@productionId`, and return one row per operation with these aliases (header values repeat on each row):

- Header: `productionId`, `jobNo` or `noDoJob`, `doNo`, `motif`, `color`, `buyer`, `construction`, and `orderQty`.
- Route: `operationNo`, `machineGroup` or `resourceGroupId`, `machineId`, and optionally `machineName`.

Use the real table and column names from your SQL Server schema. The **Uji koneksi** action checks connectivity and credentials, while **Get Data dari AX** also validates and executes the configured query. Use a dedicated SQL login with read-only permissions on only the required tables.

For an existing PostgreSQL database, apply `server/database/migrations/001-ax-sqlserver-config.sql`. The schema is also included in `server/database/schema.sql` for new databases. Before saving a SQL Server password, set `AX_SQLSERVER_ENCRYPTION_KEY` in `server/.env` to a persistent random 32-byte key encoded as Base64, then restart the API. Generate one locally with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

The API encrypts the saved SQL Server password with AES-256-GCM; it never sends the password back to the browser. Keep the encryption key backed up and unchanged across restarts. Replacing it makes the saved password unreadable, so enter the SQL Server password again after rotating the key.

## Included workflow

- Login with username, password, and shift.
- Admin login proceeds without a shift; operator login reveals a required selector for all active shifts after valid credentials and records the selected shift on the account.
- Admin-only Account module for creating users, changing role/shift assignments, activating or deactivating accounts, and resetting passwords. Account passwords must contain at least 10 characters.
- Admin-only Jobcard module for adding, viewing, editing, and deleting AX queue rows, including optional `OprId` and `OprName` fields. Rows marked `IsExecuted=true` are read-only; because the existing table has no primary key, edits use a temporary PostgreSQL row locator with snapshot checks and may require refreshing if the row changes.
- Operators can edit only their own transactions; admins can view and edit all transactions, including each creator's user ID and username.
- Scan a production-card QR or enter its payload manually; sample QR:
  `P.012026.000002;RTR.2025.DEC.122;LL;NM 0691;Bw;5637232326;5637237732;5637263903;2,500.00;0.00;;`
- Scan a machine QR in `group;machine-id` form or enter it manually.
  - CALENDER: `CALENDER;CAL-001`
  - BAGI GREIGE: `BAGI GREIGE;BG-001`
  - PNONE: `PNONE;AF1`
- Create, browse, and edit process transactions; server validates timing, quantity, active machine, and production route, and writes audit history.
- Duplicate submissions are protected with a per-form idempotency key.
- Each saved transaction is also written to the existing `public.jobcard` AX queue (the table must already exist). New transactions create a row; edits update a matching pending row by production, job, operation, and start date/time, or enqueue a new row if none is pending. AX date/time strings use `dd-MM-yyyy` and `HH:mm:ss` in `Asia/Jakarta`; `IsExecuted` starts as `false`, and notes are limited to 100 characters.
- Camera scanning uses the browser's `BarcodeDetector` API where supported. Manual entry remains available on every device.

## Structure

- `client/src/features`: login, Account, and production-tracking UI.
- `server/src/controllers`: HTTP request handlers.
- `server/src/services/account-service.js`: account validation and admin operations.
- `server/src/services`: business rules and authentication.
- `server/src/models`: PostgreSQL queries.
- `server/src/routes`: versioned API routes.
- `server/database`: schema and demonstration seed data.

For production deployment, replace the demonstration secret and credentials, serve over HTTPS, and configure allowed origins and database credentials through environment variables.
