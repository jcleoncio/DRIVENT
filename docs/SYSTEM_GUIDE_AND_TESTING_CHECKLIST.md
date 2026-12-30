# Drivent — Business & Technical System Guide + Testing Checklist

This guide explains **how Drivent works from two perspectives**:
1. **Business / User View** — How a rental business owner (Admin), front-desk operator (Staff), and renter (Customer) use the system day to day.
2. **Developer / Technical View** — How the Laravel + Inertia + React architecture enforces every rule safely in the background.
3. **End-to-End Manual Testing Checklist** — A step-by-step QA script you can run in your browser to verify every critical workflow.

---

## 1. Roles & Access Control

Drivent uses **Spatie Laravel Permission** (`roles`: `customer`, `staff`, `admin`) enforced on the server via route middleware in `routes/web.php`:

| Role | What they can do | Main Entry Point |
|---|---|---|
| **Guest** (not logged in) | Browse the landing page (`/`), search the public catalog (`/vehicles`), and view vehicle specs & availability (`/vehicles/{id}`). Cannot book until signed in. | `/` and `/vehicles` |
| **Customer** | Submit reservation requests with ID/license uploads, track bookings (`/my/reservations`), upload down-payment transfer receipts, and cancel reservations. | `/my/reservations` |
| **Staff** | Default landing is `/staff/dashboard`. Manages reservation queue (`/staff/reservations`), verifies/rejects IDs, approves/rejects bookings, verifies transfer proofs, records cash/bank payments, handles pickup & return inspections, prints receipts, downloads reservation ZIP archives, messages customers, replaces vehicles, and cancels by business. | `/staff/dashboard` |
| **Admin** | Everything Staff can do, plus: Executive Dashboard (`/dashboard`), Financial & Utilization Reports (`/admin/reports`), Fleet & Category management (`/admin/vehicles`, `/admin/categories`), User Account Management (`/admin/staff-accounts`), and Business Policy & Payment Channel settings (`/admin/settings`). | `/dashboard` |

> **Technical note:** During UI development, `'verified'` email middleware was temporarily removed from `routes/web.php` and `routes/settings.php` so you can test without an SMTP server. It should be restored before production.

---

## 2. How the Core Rental Lifecycle Works

Every reservation moves through a strict state machine managed by `App\Services\ReservationWorkflowService`:

```text
Pending ──► Awaiting Down Payment ──► Confirmed ──► Active ──► Completed
   │                 │                    │
   ├─► Rejected      ├─► Expired          ├─► Cancelled (Customer or Business)
   └─► Cancelled     └─► Cancelled        └─► No-show (3h* after pickup)
```

### Step-by-Step Business & Technical Flow

#### A. Browsing & Availability Search
* **Business view:** Customers enter pickup/return dates on `/vehicles`. Only cars that are `available` (not `maintenance` or `retired`) and free during those dates appear.
* **Technical view:** `VehicleAvailabilityService` checks the `vehicle_booking_blocks` table.
  * **Important rule:** A `pending` reservation does **not** block a car (so unverified spam requests don't lock your fleet).
  * A car is blocked only when a reservation is `awaiting_down_payment`, `confirmed`, or `active`.
  * Each block extends from `pickup_at` to `expected_return_at + vehicle_gap_hours_snapshot` (default **3 hours** turnaround buffer for cleaning/inspection).

#### B. Booking Submission & Policy Snapshots
* **Business view:** On `/vehicles/{id}`, a customer clicks **Request this car**, enters trip dates, profile details (phone, DOB, address), driver's license expiry, and uploads 2 private files (Driver's License + Secondary ID).
* **Technical view:**
  * **Minimum age** (default `21`) is checked against `date_of_birth` at pickup.
  * **Rental periods** = 24-hour blocks rounded **up** (`rental_fee = daily_rate × rented_periods`).
  * **Policy Snapshots:** At submission, the `reservations` row copies current rates and rules (`daily_rate_snapshot`, `down_payment_percent_snapshot`, `down_payment_amount_snapshot`, `security_deposit_snapshot`, `hourly_late_fee_snapshot`, etc.). If you later change prices or settings in `/admin/settings`, existing bookings keep the exact terms they were booked under.
  * **Private Storage:** Uploaded IDs/licenses are stored on the `private` disk (`storage/app/private`) and served only through `ReservationDocumentController` after checking owner or `staff|admin` authorization.

#### C. Document Verification & Approval
* **Business view:** Staff open `/staff/reservations/{id}` → **Overview & Documents**, download & inspect the IDs, verify (or reject) each document, and click **Approve**.
* **Technical view:**
  * Inside a database transaction (`DB::transaction`) with row locks (`lockForUpdate`), `ReservationWorkflowService::approve()` re-checks vehicle availability so two staff members cannot double-book the same car concurrently.
  * It inserts a row into `vehicle_booking_blocks` and sets `down_payment_due_at` = `min(now + 24h*, pickup_at)`.

#### D. Down Payment (Transfer Proof or Cash)
* **Business view:**
  * **Customer online transfer:** Sees company GCash / Bank Transfer details & QR code on `/my/reservations/{id}`, sends the exact down payment (`30%*` of rental fee), and submits the reference number + receipt image/PDF.
  * **Staff verification:** Staff check their actual bank/GCash app to confirm funds arrived, then click **Verify** on the proof (or **Record down payment** directly if the customer paid cash in person).
* **Technical view:**
  * Submitting a proof creates a `payment_submissions` row (receipt stored on the `private` disk, served via `PaymentSubmissionProofController`).
  * A pending proof protects the reservation from auto-expiring at the deadline. If staff reject it after the deadline, the reservation transitions to `expired` and releases the `vehicle_booking_blocks` row.
  * Approving a proof creates a `payments` row (`kind = down_payment`), links it to the submission, and moves the reservation to `confirmed`.

#### E. Pickup & Handover
* **Business view:** When the customer arrives, staff click **Record pickup**, enter the odometer reading, fuel level (in eighths `0/8`–`8/8`), condition/damage notes, upload at least 1 inspection photo, and collect the **remaining rental balance** + **full security deposit**.
* **Technical view:**
  * Creates a `rental_events` row (`event_type = pickup`) + `rental_event_photos` on the `private` disk.
  * Creates `payments` rows for `balance` and `security_deposit`.
  * Moves status to `active`. An `active` vehicle stays unavailable (even if overdue) until return is recorded.

#### F. Return Inspection, Late Fees, Fuel & Deposit Settlement
* **Business view:** When the car comes back, staff click **Record return**, enter return odometer, return fuel level, condition notes, inspection photos, and any itemized charges (e.g., fuel mismatch, damage, cleaning).
* **Technical view:**
  * **Late fee calculation:** After the `pickup_grace_minutes_snapshot` (default `60 min`), started late hours are billed at `hourly_late_fee_snapshot`. Once lateness exceeds `extra_day_threshold_hours_snapshot` (default `4 hours`), hourly fees are replaced by full `daily_rate_snapshot` per started 24-hour late period.
  * **Fuel rule:** Return fuel must match pickup fuel. If it's lower, staff enter the actual itemized `fuel` charge (no guessed per-liter price).
  * **Deposit allocation:** Charges are deducted from `security_deposit` first (`deposit_deductions`). Any leftover deposit is refunded (`deposit_refund`), and any excess charges beyond the deposit remain visible as **Outstanding Charges** for later collection (`Collect charges` modal).
  * **Release:** Moves reservation to `completed` and deletes its `vehicle_booking_blocks` row so the car is available again (after the 3-hour gap).

#### G. Cancellations, Replacements & Automated Scheduler
* **Customer cancel:** `>= 48h*` before pickup → eligible for full down-payment refund; `< 48h*` → down payment forfeited.
* **Business cancel:** Always eligible for full down-payment refund, or staff can use **Replace vehicle** (with customer agreement) to swap to another available car.
* **Automated transitions (`routes/console.php`):** Every minute, `ReservationWorkflowService::processScheduledTransitions()` expires unpaid approvals past `down_payment_due_at` (without pending proofs) and marks confirmed bookings as `no_show` `3 hours*` after pickup time.

---

## 3. End-to-End Manual Testing Checklist

Run through this checklist in order in your browser (using `composer run dev` or your local server + `npm run dev`):

### Test 1: Admin Setup & Configuration
- [ ] **Login as Admin** (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` after `php artisan db:seed`).
- [ ] **Executive Dashboard (`/dashboard`)**: Verify KPI cards, Recharts charts (Revenue Breakdown, Reservation Activity, Fleet Status), and Recent Reservations table load cleanly in both Light and Dark mode.
- [ ] **Business Settings (`/admin/settings`)**:
  - [ ] Switch between **Booking & Late Rules** and **Payment Channels** tabs.
  - [ ] Toggle **GCash** and/or **Bank Transfer** on, fill in account details, upload a GCash/BPI QR screenshot (verify it auto-crops to QR-only preview), and save.
- [ ] **Vehicle Categories (`/admin/categories`)**:
  - [ ] Click **Add category** → fill modal → submit → verify new row appears.
  - [ ] Click **Edit** → update rate → save.
  - [ ] Test **Remove** on an unused category.
- [ ] **Fleet Vehicles (`/admin/vehicles`)**:
  - [ ] Click **Add vehicle** → select category (verify default rate/deposit auto-fill), upload 3+ photos, save.
  - [ ] Click **Edit** → drag-and-drop photos to reorder or delete a photo, update mileage/status, save.
  - [ ] Test Search, Category filter, and Status filter dropdowns.
- [ ] **User Account Management (`/admin/staff-accounts`)**:
  - [ ] Verify summary cards (`Total Users`, `Admins`, `Staff`, `Customers`, `Deactivated`).
  - [ ] Test Search, Role filter, Status filter, and Sort dropdowns.
  - [ ] Click **Create staff / admin** → create a `staff` user → verify it appears in the table.
  - [ ] Test **Reset password** and **Deactivate / Reactivate** via the row action menu.

### Test 2: Public Catalog & Customer Booking
- [ ] **Landing & Catalog (`/` and `/vehicles`)**:
  - [ ] Verify Drivent light/dark logo renders properly in the header.
  - [ ] Filter by category, transmission, price, and future pickup/return dates.
- [ ] **Vehicle Detail (`/vehicles/{id}`)**:
  - [ ] Open a vehicle with **3+ photos** → verify the **Carousel** arrows and dot indicators work.
  - [ ] Register or log in as a **Customer** (age >= 21).
  - [ ] Click **Request this car** → fill trip dates, phone, DOB, address, license expiry, and upload 2 files (JPG/PNG/PDF).
  - [ ] Confirm redirect/toast and that the booking appears in `/my/reservations` as **Pending**.
- [ ] **Non-blocking check:** While the reservation is still `Pending`, search `/vehicles` for the exact same dates — confirm the car is still shown as available.

### Test 3: Staff Verification, Approval & Down Payment
- [ ] **Login as Staff** → check `/staff/dashboard` (verify **Requests to review** incremented).
- [ ] Open `/staff/reservations` → filter by `Pending` → click **Manage** on the new reservation.
- [ ] **Documents:** Preview both IDs inline (or download / click **Download All (ZIP)**), then click **Verify** on each document via the modal.
- [ ] **Approve:** Click **Approve** → confirm status changes to **Awaiting down payment** and `down_payment_due_at` is set.
- [ ] **Blocking & Reserved Windows check:** Open `/vehicles/{id}` — confirm the approved window appears under **Reserved & Unavailable Windows** and picking overlapping dates disables booking submission.
- [ ] **Customer Payment Proof & Messaging:**
  - [ ] Log back in as the **Customer** → open `/my/reservations/{id}` → confirm the 5-step progress bar is at step 2 (**Down payment**) and GCash/BPI branded cards display your details + cropped QR.
  - [ ] Send a message in **Messages with Staff** (or test **Request vehicle change**).
  - [ ] Click **Submit payment proof** → choose method, enter reference, upload receipt → submit.
- [ ] **Staff Payment Verification:**
  - [ ] As **Staff**, go to **Payments & Proofs** tab → download receipt → click **Verify** → confirm funds received.
  - [ ] Verify status moves to **Confirmed** and a `down_payment` row appears in **Recorded Payments**.

### Test 4: Pickup, Return & Settlement
- [ ] **Pickup:** As **Staff**, click **Record pickup** → enter odometer, fuel level (e.g. `6/8`), condition notes, upload inspection photo, select payment methods for **Remaining balance** and **Security deposit** → submit.
  - [ ] Verify status is now **Active** and **Security Deposit Held** updates.
- [ ] **Return:** Click **Record return** → enter higher odometer, lower fuel level (e.g. `4/8`), upload return photo, click **Add charge** (e.g. Fuel `500.00`), select deposit refund method → submit.
  - [ ] Verify status moves to **Completed**, deposit deduction is recorded, and **Inspections & Charges** tab shows both pickup & return records + inline photo previews.
  - [ ] Click **Print receipt** on the completed reservation and confirm the `80mm` formal receipt renders cleanly in print preview.

### Test 5: Edge Cases & Admin Reports
- [ ] **Cancellation / Replacement:** Create another test booking, approve it, and test either **Replace vehicle** or **Cancel by business** as Staff.
- [ ] **Admin Reports (`/admin/reports`)**:
  - [ ] Use the **DatePicker** (`From` / `Through`) to filter the current month.
  - [ ] Verify Net Revenue, Rental Payments, Deposit Deductions, Utilization %, and Charges by Type reflect your test transactions.
  - [ ] Click **CSV** to verify report export downloads cleanly.
- [ ] **Account Settings (`/settings/profile`, `/settings/security`, `/settings/appearance`)**:
  - [ ] Switch between Light, Dark, and System themes and verify contrast + collapsed sidebar logo behavior.
