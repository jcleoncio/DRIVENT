# Drivent: Car Rental Management System

## Overview
Single-company, **self-drive only** car rental system with a public booking site and an internal management dashboard. It should be reusable by other rental businesses through settings. No multi-tenancy or payment gateway; transfer payments use customer-submitted proof and staff verification.

## Stack (already installed)
Laravel 13, PHP 8.6, React + TypeScript, Inertia v3, Tailwind CSS v4, shadcn/ui (Radix), Lucide, Recharts, Sonner, jsQR, Pest, Spatie Laravel Permission, MariaDB 10.4 (XAMPP).

## Roles
- **Customer:** books cars and tracks own reservations. Browsing needs no account; booking does.
- **Staff:** verifies documents, approves bookings, records payments, handles pickup and return.
- **Admin:** everything staff can do, plus vehicles, users, rates, settings and reports.

## Reservation statuses
Pending → Awaiting down payment → Confirmed → Active → Completed

Other outcomes: Rejected, Cancelled, Expired, No-show.

## Business rules (values marked * are admin settings)
### Booking
- Minimum age 21*. Requires a valid driver's license and a second ID.
- Rental fee = daily rate × number of 24-hour periods (partial days round up, subject to the late rules below).
- A Pending request does not hold the car. Approval does, after re-checking availability.
- Awaiting down payment, Confirmed and Active reservations block the car's dates.
- 3-hour* gap between rentals. No overlaps, including under concurrent approvals.

### Payments
- Down payment 30%* of the rental fee, due within 24 hours* of approval or before pickup, whichever is first. Otherwise Expired.
- Balance and security deposit are paid at pickup.
- Customers can submit GCash/e-wallet or bank-transfer receipts for the exact down payment using configured company account details. Staff must verify funds actually arrived before recording the payment and confirming the reservation.
- A proof submitted before the payment deadline keeps the reservation awaiting staff review; if staff rejects it after the deadline, the reservation expires. Cash payments are recorded directly by staff.
- Deposit is tracked separately from rental fees.

### Cancellation
- 48 hours* or more before pickup: full down payment refund.
- Less than 48 hours: down payment forfeited.
- No-show, marked 3 hours* after pickup time: down payment forfeited.
- Cancelled by the business: full refund, or a replacement car if the customer agrees.

### Pickup and return
- Staff record odometer, fuel level, condition, notes, and private inspection photos at pickup and return.
- Pickup records the remaining rental balance and full security deposit before the reservation becomes Active.
- An Active reservation keeps the vehicle unavailable, including when overdue, until staff records its return.
- After the 1-hour* return grace period, charge started hours at the snapshotted hourly rate. Beyond the 4-hour* threshold, replace hourly late fees with a full snapshotted daily rate for each started 24 hours late.
- Return fuel must match the pickup level. When it does not, staff enter the actual itemized fuel charge; no fuel unit price is assumed.
- Apply itemized charges against the security deposit, refund any remaining deposit, and collect any excess charges separately. Outstanding excess remains visible for later collection.

## Security and privacy
- IDs and licenses go on a private disk, viewable only by the owner and authorized staff.
- Pickup and return inspection photos stay on a private disk and require reservation-owner or staff authorization to download.
- Require verified email addresses for customer booking and all staff/admin operations; send verification mail when an administrator provisions a staff account.
- Enforce permissions on the server.
- Log who approved, rejected, cancelled or recorded a payment.

## Modules (all completed)
1. Accounts, roles, and admin user management (search/filter/sort, password reset, deactivate/reactivate, delete)
2. Vehicles and categories (modal CRUD + drag-and-drop photo ordering)
3. Public catalog and availability search (auto-carousel cards, reserved date windows, conflict blocking)
4. Reservations, document verification, and customer–staff messaging (`reservation_messages`)
5. Payments, deposits, and QR-only auto-cropped GCash/BPI transfer instructions
6. Pickup and return (mileage auto-update, inline file preview, ZIP archive download, formal 80mm printable receipt)
7. Executive admin dashboard, staff operations dashboard, reports + CSV export, and configurable booking/payment settings
