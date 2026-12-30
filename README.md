# Drivent — Self-Drive Car Rental Management System

Drivent is a single-company, **self-drive** car rental platform with a public booking catalog, customer reservation portal, staff operations workspace, and executive admin dashboard. Built with Laravel 13, Inertia v3, React + TypeScript, Tailwind CSS v4, and shadcn/ui.

---

## Key Features

### Public Catalog & Customer Portal
* **Landing & Fleet Catalog**: Video hero landing page, searchable/filterable vehicle catalog (category, transmission, seats, price range, live date availability), and auto-cycling vehicle photo cards.
* **Live Availability & Conflict Blocking**: Displays active **Reserved & Unavailable Windows** on each vehicle (including turnaround buffer) and prevents overlapping booking dates.
* **Booking & Document Upload**: Modal reservation request with age/license validation and private-disk upload for Driver's License and Secondary ID.
* **Down-Payment & Tracking**: 5-step reservation progress bar (`Pending → Down payment → Confirmed → Active → Completed`), GCash & Bank Transfer cards with QR code display, transfer receipt submission, cancellation rules, **Request vehicle change** modal, and direct customer–staff messaging.

### Staff Operations
* **Operations Dashboard**: Daily dispatch view with pickup/return schedules, active/overdue counts, and pending verification queues.
* **Reservation Management**: Modal-driven workflow for document verification (with inline image/PDF preview), booking approval/rejection, payment proof verification, cash/transfer payment recording, pickup & return inspections (odometer, fuel in eighths, condition photos), itemized charges, deposit settlement, vehicle replacement, and business cancellation.
* **Exports & Printing**: One-click **Download All (ZIP)** reservation packet and a formal **`80mm` printable transaction receipt**.

### Admin Workspace
* **Executive Dashboard & Reports**: Month-to-date KPIs, **Recharts** visualizations (Revenue Breakdown, Reservation Activity, Fleet Status), date-range filtering, fleet utilization metrics, and CSV report export.
* **Fleet & Categories**: Modal CRUD for vehicle categories and fleet vehicles with **drag-and-drop photo reordering**.
* **User Account Management**: Manage all `admin`, `staff`, and `customer` accounts with search, role/status filtering, sorting, admin password reset, account deactivation/reactivation, and safe deletion.
* **Business Settings**: Configurable booking policies (minimum age, turnaround gap, down-payment %, deadlines, cancellation window, late-return fees) and GCash/BPI payment channels with **automatic QR-only image cropping**.

---

## Tech Stack

* **Backend**: Laravel 13, PHP 8.6, Laravel Fortify, Spatie Laravel Permission, MariaDB 10.4
* **Frontend**: React 19, TypeScript, Inertia.js v3, Laravel Wayfinder, Tailwind CSS v4
* **UI & Utilities**: shadcn/ui (Radix UI), Lucide React, Recharts, Sonner, jsQR
* **Testing & Formatting**: Pest 5, Laravel Pint, Vite+ (`vp check`, `tsc --noEmit`)

---

## Local Setup

1. **Install dependencies**
   ```bash
   composer install
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```
   Update `.env` with your database credentials and initial admin account:
   ```env
   DB_CONNECTION=mariadb
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=drivent
   DB_USERNAME=root
   DB_PASSWORD=

   ADMIN_NAME="Drivent Admin"
   ADMIN_EMAIL="admin@drivent.test"
   ADMIN_PASSWORD="your-strong-password"
   ```

3. **Migrate, link storage, and seed**
   ```bash
   php artisan migrate
   php artisan storage:link
   php artisan db:seed
   ```

4. **Run the development server**
   ```bash
   composer run dev
   ```
   *(Or run `php artisan serve` and `npm run dev` in separate terminals.)*

---

## Useful Commands

```bash
# Build production frontend assets
npm run build

# TypeScript & frontend checks
npm run types:check
npm run check

# Run PHP/Pest test suite
php artisan test --compact

# Check or fix PHP code style
vendor/bin/pint --test
vendor/bin/pint

# Run scheduled transitions (unpaid expiry & no-shows)
php artisan schedule:run

# Wipe and re-run all migrations cleanly
php artisan migrate:fresh
```

---

## Documentation

* [`docs/DRIVENT.md`](docs/DRIVENT.md) — Business rules, reservation lifecycle, and modules
* [`docs/DATABASE.md`](docs/DATABASE.md) — ERD and table schemas
* [`docs/UI_OVERHAUL_SUMMARY.md`](docs/UI_OVERHAUL_SUMMARY.md) — UI architecture, Liquid Glass theme, and packages
* [`docs/SYSTEM_GUIDE_AND_TESTING_CHECKLIST.md`](docs/SYSTEM_GUIDE_AND_TESTING_CHECKLIST.md) — Business/technical walkthrough and QA checklist
* [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Production deployment checklist
