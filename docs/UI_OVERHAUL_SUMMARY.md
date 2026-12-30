# Drivent UI Overhaul Summary

This document summarizes the completed UI modernization across **Phases 1–5** and all post-phase polish & feature revisions, including the libraries and packages used.

---

## Completed Phases & Revisions

### Phase 1 — Design System, Liquid Glass Theme & App Shell
* **Monochrome Liquid Glass Theme (`resources/css/app.css`)**:
  * Configured a minimalist black/white primary palette (`--primary` black in light mode, white in dark mode) with ambient radial background gradients and `.liquid-glass` translucent surfaces across light and dark modes.
  * Added `@media print` rules targeting `#printable-receipt-portal` for clean `80mm` thermal/formal receipt printing.
* **Shared UI & App Primitives (`resources/js/components/`)**:
  * `ui/card.tsx`, `ui/dialog.tsx`, `ui/dropdown-menu.tsx`, `ui/select.tsx`, `ui/button.tsx` — Frosted `backdrop-blur` Liquid Glass surfaces, specular highlights, and crisp borders.
  * `ui/table.tsx`, `ui/tabs.tsx`, `ui/switch.tsx`, `ui/date-picker.tsx`, `ui/carousel.tsx` — New York style shadcn/ui (Radix) primitives.
  * `page-header.tsx`, `stat-card.tsx`, `status-badge.tsx`, `empty-state.tsx`.
* **Navigation & Branding**:
  * `app-logo-icon.tsx` & `app-logo.tsx` — Drivent light/dark logos (`/drivent_lght.jpeg` & `/drivent_drk.jpeg`), hiding the `"Drivent"` wordmark when the sidebar is collapsed.
  * `app-sidebar.tsx` — Role-grouped navigation (**Overview**, **Operations**, **Bookings**, **Administration**). Removed **Staff dashboard** from Admin navigation, and removed the generic **Dashboard** link for Staff-only users so **Staff dashboard** is their default landing page.

### Phase 2 — Admin Workspace, Executive Dashboard & User Management
* **Executive Admin Dashboard (`app/Http/Controllers/DashboardController.php`, `resources/js/pages/dashboard.tsx`)**:
  * Month-to-date `RentalReportService` KPIs, live operational counts, **Recharts** visualizations (Revenue Breakdown `BarChart`, Reservation Activity `BarChart`, Fleet Status `PieChart` donut + capacity bar), and Recent Reservations `Table`.
* **Modal-Driven Fleet & Category CRUD**:
  * `admin/vehicles/index.tsx` — Table-based fleet directory with compact filter bar, `Dialog` modals for Add/Edit/Remove, and **drag-and-drop photo reordering** (`reorderPhotos`).
  * `admin/categories/index.tsx` — Table-based category list with Add/Edit/Remove `Dialog` modals.
* **User Account Management (`app/Http/Controllers/Admin/StaffAccountController.php`, `resources/js/pages/admin/staff-accounts.tsx`)**:
  * Expanded to manage **all users** (`admin`, `staff`, `customer`) with role counts, search (name/email/phone), role filter, status filter (`active`/`deactivated`), sorting, and `DropdownMenu` actions (**Reset password**, **Deactivate / Reactivate**, **Delete account**) in `Dialog` modals.
* **Reports & Business Settings**:
  * `admin/reports.tsx` — `DatePicker` range filters, CSV export, `StatCard`s, Recharts charts, and `Table` views.
  * `admin/settings.tsx` & `resources/js/lib/extract-qr-image.ts` — Tabbed settings with `Switch` toggles and **QR-only image upload** for GCash and BPI (automatically detects and crops out surrounding screenshots/logos using `jsQR`).

### Phase 3 — Staff Operations Workspace
* `staff/dashboard.tsx` — Default landing page for staff with `StatCard`s and upcoming pickup/return schedules.
* `staff/reservations/index.tsx` — shadcn/ui `Table` queue with Radix `Select` status filtering and `StatusBadge`s.
* `staff/reservations/show.tsx` — Tabbed reservation workspace (**Overview & Documents**, **Payments & Proofs**, **Inspections & Charges**, **Status History**, **Messages**) with:
  * All operational forms in `Dialog` modals (Approve, Reject, Verify/Reject Document, Verify/Reject Payment Proof, Record Payment/Refund, Record Pickup with `current_mileage` pre-fill, Record Return, Collect Charges, Replace Vehicle, Cancel by Business).
  * **Inline File Preview** (`?inline=1`) modal for IDs, receipts, and inspection photos.
  * **Download All (ZIP)** archive button (`GET /staff/reservations/{reservation}/archive`).
  * **Formal Printable Receipt** (`80mm` receipt modal using a `document.body` portal).
  * **Customer–Staff Messaging** thread.

### Phase 4 — Public Catalog & Customer Portal
* `public-catalog-header.tsx` — Hidden when authenticated (`hideWhenAuthenticated`) so logged-in users don't see redundant public nav buttons.
* `welcome.tsx` — Hero section featuring `/dvbg.mp4` video background with dark gradient scrim and featured vehicles grid.
* `public-vehicle-card.tsx` — Auto-cycling photo carousel (every 3.5s) with indicator dots and `current_mileage` display.
* `vehicles/index.tsx` — Compact filter bar with full-width Radix `Select` dropdowns, `EmptyState`, and pagination.
* `vehicles/show.tsx` — 3+ photo `Carousel`, `current_mileage` display, **Reserved & Unavailable Windows** schedule from `vehicle_booking_blocks`, real-time date-conflict blocking, and **Request this car** `Dialog` modal.
* `reservations/index.tsx` & `reservations/show.tsx` — 5-step progress tracker, GCash (`/gcash.jpg`) & BPI (`/bpi.jpg`) dark-gradient payment cards, **Submit payment proof** modal, **Cancel reservation** modal, **Request vehicle change** modal, and **Messages with Staff** conversation box.

### Phase 5 — Auth & Account Settings
* `layouts/auth/auth-simple-layout.tsx` — Centered 2-column card with `/dvbg.mp4` video, Drivent logo, and slogan on the left; auth form on the right.
* `components/auth-credentials-card.tsx`, `pages/auth/login.tsx`, `pages/auth/register.tsx` — Smooth sliding pill toggle between **Log in** and **Sign up** (passkey removed).
* `pages/settings/profile.tsx` — `Sonner` toast feedback on profile save and fixed `ProfileController::destroy()` (`Auth::logoutCurrentDevice()`).

---

## Libraries & Packages Used

### Frontend (`package.json`)
* **Core**: `react` (`^19.2.0`), `react-dom` (`^19.2.0`), `@inertiajs/react` (`^3.0.0`), `@laravel/vite-plugin-wayfinder` (`^0.1.3`), `typescript` (`^5.7.2`)
* **Styling**: `tailwindcss` (`^4.0.0`), `@tailwindcss/vite` (`^4.1.11`), `tw-animate-css` (`^1.4.0`), `class-variance-authority` (`^0.7.1`), `clsx` (`^2.1.1`), `tailwind-merge` (`^3.0.1`)
* **Radix UI (shadcn/ui)**: `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-select`, `@radix-ui/react-label`, `@radix-ui/react-slot`, `@radix-ui/react-separator`, `@radix-ui/react-avatar`, `@radix-ui/react-checkbox`, `@radix-ui/react-collapsible`, `@radix-ui/react-navigation-menu`, `@radix-ui/react-tooltip`, `@radix-ui/react-toggle`, `@radix-ui/react-toggle-group`
* **Icons, Charts, QR & Notifications**: `lucide-react` (`^0.475.0`), `recharts` (`^3.11.3`), `sonner` (`^2.0.0`), `jsqr`

### Backend (`composer.json`)
* `laravel/framework` (`^13.17`), `inertiajs/inertia-laravel` (`^3.0`), `laravel/fortify` (`^1.45.0`), `laravel/wayfinder` (`^0.1.14`), `spatie/laravel-permission` (`^8.6`)

---

## Pre-Production Checklist
1. Restore the `'verified'` email middleware in `routes/web.php` and `routes/settings.php`, and configure SMTP in `.env`.
2. Run `php artisan migrate --force`, `php artisan storage:link`, `npm run build`, and `php artisan test --compact`.
3. Configure `* * * * * php artisan schedule:run` cron per `docs/DEPLOYMENT.md`.
