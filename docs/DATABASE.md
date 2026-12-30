# Drivent Database Design

## Existing tables

Reuse the existing `users` table and its authentication fields, including:
- `id`, `name`, `email`, `email_verified_at`, `deactivated_at` (nullable timestamp added for admin account deactivation), `password`, `remember_token`, timestamps
- `two_factor_secret`, `two_factor_recovery_codes`, `two_factor_confirmed_at`
- `passkeys` and the existing password-reset, session, cache, and queue tables

Reuse the existing Spatie tables unchanged:
- `roles`
- `permissions`
- `model_has_roles`
- `model_has_permissions`
- `role_has_permissions`

The existing `passkeys` table has `id`, `user_id`, `name`, `credential_id`, `credential`, `last_used_at`, timestamps, a unique `credential_id`, and an index on `user_id`.

Seed these roles: `customer`, `staff`, `admin`. Assign one or more roles through `model_has_roles`; no separate role column is added to `users`.

`BIGINT UNSIGNED` primary and foreign keys are used for Laravel convention and MariaDB 10.4 compatibility. Timestamps use `DATETIME(0)`. `DECIMAL(12,2)` is used for money.

## ERD

```mermaid
erDiagram
    USERS ||--o{ CUSTOMER_PROFILES : has
    USERS ||--o{ PASSKEYS : has
    USERS ||--o{ RESERVATIONS : books
    USERS ||--o{ RESERVATION_DOCUMENTS : uploads
    USERS ||--o{ PAYMENT_SUBMISSIONS : submits
    USERS ||--o{ PAYMENT_SUBMISSIONS : reviews
    USERS ||--o{ AUDIT_LOGS : acts
    USERS ||--o{ RESERVATION_MESSAGES : sends

    VEHICLE_CATEGORIES ||--o{ VEHICLES : groups
    VEHICLES ||--o{ VEHICLE_PHOTOS : has
    VEHICLES ||--o{ RESERVATIONS : is_reserved
    VEHICLES ||--o{ VEHICLE_BOOKING_BLOCKS : has

    RESERVATIONS ||--o{ RESERVATION_DOCUMENTS : contains
    RESERVATIONS ||--o{ RESERVATION_STATUS_HISTORY : has
    RESERVATIONS ||--o{ VEHICLE_BOOKING_BLOCKS : owns
    RESERVATIONS ||--o{ PAYMENTS : has
    RESERVATIONS ||--o{ PAYMENT_SUBMISSIONS : receives
    PAYMENTS ||--o| PAYMENT_SUBMISSIONS : verified_from
    RESERVATIONS ||--o{ RESERVATION_CHARGES : has
    RESERVATIONS ||--o{ DEPOSIT_DEDUCTIONS : has
    RESERVATIONS ||--o{ RENTAL_EVENTS : has
    RESERVATIONS ||--o{ RESERVATION_MESSAGES : has

    RESERVATION_CHARGES ||--o{ DEPOSIT_DEDUCTIONS : is_deducted_from
    RENTAL_EVENTS ||--o{ RENTAL_EVENT_PHOTOS : has
```

## Accounts and documents

### `customer_profiles`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `user_id` | BIGINT UNSIGNED | No | UNIQUE FK to `users.id`; cascade delete |
| `phone` | VARCHAR(32) | Yes | - |
| `date_of_birth` | DATE | No | Index for age checks |
| `address` | VARCHAR(500) | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

### `reservation_documents`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `uploaded_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `document_type` | ENUM('drivers_license','secondary_id','other') | No | Composite `(reservation_id, document_type)` |
| `disk` | VARCHAR(32) | No | - |
| `path` | VARCHAR(500) | No | - |
| `original_name` | VARCHAR(255) | No | - |
| `mime_type` | VARCHAR(100) | No | - |
| `size_bytes` | BIGINT UNSIGNED | No | - |
| `verification_status` | ENUM('pending','verified','rejected') | No; default `pending` | Index |
| `expires_at` | DATE | Yes | Composite `(document_type, expires_at)` |
| `verified_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `verified_at` | DATETIME(0) | Yes | - |
| `rejection_reason` | VARCHAR(500) | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Store files on the private disk only. Do not expose the file path publicly; authorize access by document owner or staff/admin permission.
For `document_type = drivers_license`, `expires_at` is required and must be on or after `reservations.expected_return_at`. A missing or expired license is a verification failure.

## Vehicles and public catalog

### `vehicle_categories`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `name` | VARCHAR(100) | No | UNIQUE |
| `slug` | VARCHAR(100) | No | UNIQUE |
| `description` | TEXT | Yes | - |
| `default_daily_rate` | DECIMAL(12,2) | No | - |
| `default_security_deposit` | DECIMAL(12,2) | No | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

### `vehicles`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `category_id` | BIGINT UNSIGNED | No | FK to `vehicle_categories.id`; restrict delete |
| `name` | VARCHAR(150) | No | - |
| `plate_number` | VARCHAR(32) | No | UNIQUE |
| `vin` | VARCHAR(32) | Yes | UNIQUE |
| `make` | VARCHAR(100) | No | - |
| `model` | VARCHAR(100) | No | - |
| `year` | SMALLINT UNSIGNED | No | - |
| `color` | VARCHAR(50) | Yes | - |
| `seats` | TINYINT UNSIGNED | No | - |
| `transmission` | ENUM('automatic','manual') | No | - |
| `current_mileage` | BIGINT UNSIGNED | No | - |
| `status` | ENUM('available','maintenance','retired') | No; default `available` | Composite `(status, category_id)` |
| `daily_rate` | DECIMAL(12,2) | No | Allows an individual vehicle override |
| `security_deposit` | DECIMAL(12,2) | No | Allows an individual vehicle override |
| `created_at`, `updated_at`, `deleted_at` | DATETIME(0) | Yes | Index `deleted_at` |

### `vehicle_photos`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `vehicle_id` | BIGINT UNSIGNED | No | FK to `vehicles.id`; cascade delete |
| `disk` | VARCHAR(32) | No | - |
| `path` | VARCHAR(500) | No | - |
| `alt_text` | VARCHAR(255) | Yes | - |
| `sort_order` | SMALLINT UNSIGNED | No; default `0` | Composite `(vehicle_id, sort_order)` |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

## Reservations and availability

### `reservations`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `customer_id` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `vehicle_id` | BIGINT UNSIGNED | No | FK to `vehicles.id`; restrict delete |
| `status` | ENUM('pending','awaiting_down_payment','confirmed','active','completed','rejected','cancelled','expired','no_show') | No; default `pending` | Composite `(vehicle_id, status, pickup_at, expected_return_at)` |
| `pickup_at` | DATETIME(0) | No | Composite availability index |
| `expected_return_at` | DATETIME(0) | No | Composite availability index |
| `rented_periods` | SMALLINT UNSIGNED | No | 24-hour periods, partial periods rounded up |
| `customer_age_at_booking` | TINYINT UNSIGNED | No | - |
| `rental_fee` | DECIMAL(12,2) | No | `daily_rate_snapshot × rented_periods`; PHP, tax-inclusive |
| `daily_rate_snapshot` | DECIMAL(12,2) | No | Copied from `vehicles.daily_rate` when submitted |
| `down_payment_percent_snapshot` | DECIMAL(5,2) | No | Percentage, copied from settings when submitted |
| `down_payment_amount_snapshot` | DECIMAL(12,2) | No | Copied/derived from `rental_fee` and setting when submitted |
| `security_deposit_snapshot` | DECIMAL(12,2) | No | Copied from effective vehicle at submission |
| `minimum_age_snapshot` | TINYINT UNSIGNED | No | Copied from settings when submitted |
| `down_payment_due_hours_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `cancellation_refund_hours_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `no_show_after_hours_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `pickup_grace_minutes_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `hourly_late_fee_snapshot` | DECIMAL(12,2) | No | Copied from settings when submitted |
| `extra_day_threshold_hours_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `vehicle_gap_hours_snapshot` | SMALLINT UNSIGNED | No | Copied from settings when submitted |
| `down_payment_due_at` | DATETIME(0) | Yes | Index |
| `approved_at` | DATETIME(0) | Yes | - |
| `approved_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `rejected_at`, `cancelled_at`, `expired_at`, `completed_at` | DATETIME(0) | Yes | - |
| `acted_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `cancellation_reason` | VARCHAR(500) | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Indexes:
- `(customer_id, status, created_at)`
- `(vehicle_id, status, pickup_at, expected_return_at)`
- `(status, down_payment_due_at)`
- `(status, pickup_at)`

### `reservation_status_history`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `from_status` | VARCHAR(30) | Yes | - |
| `to_status` | VARCHAR(30) | No | Composite `(reservation_id, created_at)` |
| `changed_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `reason` | VARCHAR(500) | Yes | - |
| `created_at` | DATETIME(0) | No | Composite index above |

### `vehicle_booking_blocks`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `reservation_id` | BIGINT UNSIGNED | No | PK and UNIQUE FK to `reservations.id`; cascade delete |
| `vehicle_id` | BIGINT UNSIGNED | No | FK to `vehicles.id`; cascade delete |
| `blocked_start_at` | DATETIME(0) | No | Composite `(vehicle_id, blocked_start_at, blocked_end_at)` |
| `blocked_end_at` | DATETIME(0) | No | Composite |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

`blocked_start_at` is `pickup_at`; `blocked_end_at` is `expected_return_at + vehicle_gap_hours_snapshot`. The gap is applied once, after the reservation. This table contains rows only for `awaiting_down_payment`, `confirmed`, and `active` reservations. An `active` reservation remains blocked until its return is recorded, even if overdue.

## Overlap prevention

Use an InnoDB transaction for approval and re-check availability under the same write operation:

1. Start a transaction and execute `SELECT id FROM vehicles WHERE id = ? FOR UPDATE`.
2. Acquiring the vehicle row lock serializes approvals that target that vehicle.
3. Query `vehicle_booking_blocks` joined to `reservations`. A block conflicts if its time range overlaps, or if its rental is `active`, has no return event, and is already past `expected_return_at`:

```sql
SELECT b.reservation_id
FROM vehicle_booking_blocks b
JOIN reservations r ON r.id = b.reservation_id
WHERE b.vehicle_id = :vehicle_id
  AND b.reservation_id <> :reservation_id
  AND b.blocked_start_at < :new_blocked_end_at
  AND (
    b.blocked_end_at > :new_blocked_start_at
    OR (
      r.status = 'active'
      AND r.expected_return_at < :now
      AND NOT EXISTS (
        SELECT 1 FROM rental_events e
        WHERE e.reservation_id = r.id AND e.event_type = 'return'
      )
    )
  )
FOR UPDATE;
```

`new_blocked_start_at` is the requested pickup; `new_blocked_end_at` is the requested return plus the gap. Public availability search must apply the same rule. Pickup must also be refused while the vehicle's previous rental has not been returned.

4. Only when the re-check finds no block, create or update `vehicle_booking_blocks` and move the reservation to `awaiting_down_payment` or `confirmed` as designed.
5. Pending requests never insert a block.
6. If approval loses the race, reject the approval as unavailable and leave the existing block unchanged.
7. Delete the block when a reservation is cancelled, expires, becomes no-show, or completes after the return is recorded.
8. When replacing a vehicle, change `reservations.vehicle_id` only after locking and re-checking availability for the replacement; log the old and new vehicle in `audit_logs`.

The `FOR UPDATE` vehicle-row lock is the primary database transaction guard. MariaDB 10.4 has no PostgreSQL-style exclusion constraint; an application transaction plus vehicle row lock is required, and no database-only cross-table unique constraint can prevent every overlap. Use InnoDB for all booking tables.

## Payments and deposit ledger

### `payments`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `recorded_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `kind` | ENUM('down_payment','balance','security_deposit','deposit_refund','refund','charge_payment') | No | Composite `(reservation_id, kind, paid_at)` |
| `method` | ENUM('cash','bank_transfer','e_wallet','other') | No | - |
| `amount` | DECIMAL(12,2) | No | Check in application: amount must be greater than zero |
| `reference` | VARCHAR(100) | Yes | - |
| `notes` | VARCHAR(500) | Yes | - |
| `paid_at` | DATETIME(0) | No | Composite index |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Indexes:
- `(reservation_id, kind, paid_at)`
- `(recorded_by, paid_at)`

Security deposits remain separately tracked by `kind = security_deposit` and `kind = deposit_refund`; they are not rental revenue.

A forfeited down payment is simply one that is not refunded. It is already counted under `down_payment`, so it gets no extra row. `down_payment`, `balance`, `charge_payment`, and `deposit_deductions` add to rental revenue; `refund` subtracts from it.

### `payment_submissions`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete; composite `(reservation_id, status, submitted_at)` |
| `submitted_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `reviewed_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `payment_id` | BIGINT UNSIGNED | Yes | Unique FK to `payments.id`; restrict delete; set only when staff approves |
| `method` | ENUM('bank_transfer','e_wallet') | No | Transfer channel used; GCash is recorded as `e_wallet` |
| `amount` | DECIMAL(12,2) | No | Server-copied down-payment snapshot; customer cannot set amount |
| `reference` | VARCHAR(100) | No | Customer-provided transfer reference |
| `disk` | VARCHAR(32) | No | Private storage disk, currently `local` |
| `path` | VARCHAR(500) | No | Private receipt path; never expose publicly |
| `original_name` | VARCHAR(255) | No | - |
| `mime_type` | VARCHAR(100) | No | - |
| `size_bytes` | BIGINT UNSIGNED | No | JPG, PNG or PDF up to 5 MB |
| `status` | ENUM('pending','approved','rejected','withdrawn') | No; default `pending` | Composite `(reservation_id, status, submitted_at)` |
| `submitted_at` | DATETIME(0) | No | Composite `(status, submitted_at)` |
| `reviewed_at` | DATETIME(0) | Yes | - |
| `rejection_reason` | VARCHAR(500) | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Store proof files on the private disk and serve them only to the reservation owner, staff, or admin through an authorized download route. A customer submission does not create a `payments` ledger row or confirm the reservation. Staff verify the transfer arrived, then approve the submission; approval creates the ledger row and confirms the reservation in one transaction. A timely pending proof keeps the awaiting reservation blocked until review. Rejection after its payment deadline expires the reservation and removes its booking block. Admin-managed GCash/bank transfer instructions and optional QR image URLs are persisted in `app_settings`.

### `deposit_deductions`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `charge_id` | BIGINT UNSIGNED | No | FK to `reservation_charges.id`; restrict delete |
| `recorded_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `amount` | DECIMAL(12,2) | No | Greater than zero; uncapped against the charge |
| `deducted_at` | DATETIME(0) | No | Composite `(reservation_id, deducted_at)` |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Each itemized charge may be paid by deposit, collected in excess of the deposit, or refunded/recovered separately. `deposit_deductions` records the amount assigned to each charge from the separately tracked security deposit. Any unpaid excess remains a collection balance and is not capped.

### `reservation_charges`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `created_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `charge_type` | ENUM('late','fuel','damage','cleaning','other') | No | Composite `(reservation_id, charge_type)` |
| `description` | VARCHAR(500) | No | - |
| `amount` | DECIMAL(12,2) | No | Greater than zero |
| `charged_at` | DATETIME(0) | No | Index |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Late charges are calculated only after the agreed `expected_return_at`. Up to the snapshotted extra-day threshold, subtract `pickup_grace_minutes_snapshot`, round remaining late time up to started hours, and multiply by `hourly_late_fee_snapshot`. Beyond that threshold, replace hourly fees with the snapshotted daily rate for each started 24 hours late. Save the final itemized amount as a `reservation_charges` row. Booking periods themselves round up per 24 hours.

## Pickup and return

### `rental_events`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; restrict delete |
| `recorded_by` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `event_type` | ENUM('pickup','return') | No | UNIQUE `(reservation_id, event_type)` |
| `occurred_at` | DATETIME(0) | No | Index |
| `odometer` | BIGINT UNSIGNED | No | - |
| `fuel_level` | TINYINT UNSIGNED | No | Fuel in eighths: 0-8; pickup and return must match exactly |
| `damage_notes` | TEXT | Yes | - |
| `notes` | TEXT | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

### `rental_event_photos`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `rental_event_id` | BIGINT UNSIGNED | No | FK to `rental_events.id`; cascade delete |
| `disk` | VARCHAR(32) | No | - |
| `path` | VARCHAR(500) | No | - |
| `caption` | VARCHAR(255) | Yes | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Pickup records the full remaining rental balance and security deposit in `payments` in the same transaction as the pickup event. The reservation becomes `active` only after that succeeds. Return records inspection data and photos, itemizes charges, allocates available deposit to those charges, records any deposit refund and collected excess, marks the reservation `completed`, and removes its booking block in one transaction. If the deposit is insufficient, the uncollected excess remains an outstanding charge balance and staff can record later collection. An `active` reservation remains unavailable past its agreed return until the return is recorded.

Fuel is stored in eighths and compared exactly. If return fuel differs from pickup, staff must enter an itemized fuel charge; no fuel unit price is assumed. Store inspection photos on the private disk and serve them only to the reservation owner or staff/admin through an authorized download route.

## Settings, reports, and audit

### `app_settings`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `key` | VARCHAR(100) | No | UNIQUE |
| `value_json` | JSON | No | - |
| `description` | VARCHAR(255) | Yes | - |
| `updated_by` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `created_at`, `updated_at` | DATETIME(0) | Yes | - |

Initial settings include minimum age, default gap hours, down-payment percentage, down-payment due hours, full-refund cancellation window, no-show threshold, pickup grace minutes, hourly late fee, and extra-day threshold. The configured currency is PHP and prices are tax-inclusive; taxes are not added separately. JSON is supported by MariaDB 10.4 as an alias for `LONGTEXT` with validation behavior; application code should validate decoded value types.

The settings table supplies new booking defaults only. Submitted reservations copy every applicable value into their snapshot columns and retain it after setting changes.

### `audit_logs`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `actor_id` | BIGINT UNSIGNED | Yes | FK to `users.id`; restrict delete |
| `action` | VARCHAR(100) | No | Composite `(entity_type, entity_id, created_at)` |
| `entity_type` | VARCHAR(100) | No | Composite |
| `entity_id` | BIGINT UNSIGNED | No | Composite |
| `old_values` | JSON | Yes | - |
| `new_values` | JSON | Yes | - |
| `ip_address` | VARCHAR(45) | Yes | - |
| `user_agent` | VARCHAR(255) | Yes | - |
| `created_at` | DATETIME(0) | No | Composite |

Log approval, rejection, cancellation, payment recording, deposit refund, pickup, return, document verification, and setting changes. Payment rows already record `recorded_by`; audit logs provide immutable history around those operations.

## Dashboard and report queries

No separate report tables are required initially. Dashboards can aggregate `reservations`, `payments`, `reservation_charges`, and `rental_events`. The design also supports the main operational reports:

- reservations by status and date
- vehicle utilization and active blocks
- rental revenue = `payments` totals for `down_payment + balance + charge_payment`, plus `deposit_deductions` totals, minus `refund` totals
- deposit exposure and refunds
- itemized charges
- overdue returns and no-shows
- staff actions through `audit_logs`

The admin report filters payment income by `payments.paid_at` and deductions by `deposit_deductions.deducted_at`. Net revenue includes down payments, balances, charge payments, and deposit deductions, then subtracts recorded down-payment refunds; security-deposit collections and security-deposit refunds are excluded. The staff dashboard summarizes current operations and upcoming pickups/returns without changing reservation history.

Scheduled utilization counts overlapping rental hours for `awaiting_down_payment`, `confirmed`, `active`, and `completed` reservations, clipped to the selected date range. Its capacity denominator uses the current count of available and maintenance vehicles; historical fleet changes are not tracked. Admins can download the report aggregates as CSV.

### `reservation_messages`

| Column | Type | Null | Foreign key / index |
|---|---|---:|---|
| `id` | BIGINT UNSIGNED | No | PK |
| `reservation_id` | BIGINT UNSIGNED | No | FK to `reservations.id`; cascade delete |
| `sender_id` | BIGINT UNSIGNED | No | FK to `users.id`; restrict delete |
| `body` | TEXT | No | - |
| `created_at`, `updated_at` | DATETIME(0) | Yes | Composite `(reservation_id, created_at)` |

## MariaDB 10.4 notes

- Use `DATETIME(0)` and `ENUM`; avoid modern generated columns and exclusion constraints.
- Use InnoDB with the existing database configuration.
- Keep foreign keys, composite indexes, and unique constraints compatible with the existing 255-character key limit. The existing Spatie migration's VARCHAR lengths and unique index remain the established style.
- Do not store rates or totals in `FLOAT` or `DOUBLE`.
- JSON values must be validated in application code because MariaDB 10.4's JSON support differs from PostgreSQL/MySQL newer versions.

## Decisions

- Currency is PHP, and all displayed prices are tax-inclusive.
- `vehicles.daily_rate` is the effective daily rate. `vehicle_categories.default_daily_rate` is only a default used when configuring vehicles.
- Fuel is recorded as an integer from 0 to 8 eighths. Pickup and return values must match exactly; mismatches create itemized fuel charges.
- Charges are itemized and uncapped. Any amount above the security deposit is collected separately from the customer.
- Rental periods round up per 24 hours. Late rules begin after the agreed `expected_return_at`, after the configured pickup grace period.
- Cancellation 48 hours or more before pickup receives a full down-payment refund. Less than 48 hours forfeits the down payment.
- An unpaid approved reservation expires at the earlier of 24 hours after approval and pickup time.
- For a replacement, staff must confirm customer agreement, then change `reservations.vehicle_id` only after ordered vehicle-row locks and an availability overlap check. Move the reservation's existing booking block without changing its dates, preserve the submitted price and fee snapshots, and log old/new vehicle IDs and the reason in `audit_logs`.
