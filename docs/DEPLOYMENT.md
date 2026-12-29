# Drivent deployment checklist

## Application settings

- Use the PHP version and extensions required by `composer.json`, MariaDB 10.4 or compatible, and a web server whose document root is the project's `public` directory.
- Configure production `APP_ENV`, `APP_URL` (HTTPS), `APP_KEY`, `APP_DEBUG=false`, database credentials, and a non-logging mail transport.
- Configure `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` before running the seeder. The seeder creates/updates that account, verifies its email, and gives it the admin role. Do not commit populated secrets.
- Set up the SMTP provider so registration and staff-account verification links can actually be delivered. `MAIL_MAILER=log` is for local development.

## Deploy and update

1. Install PHP dependencies without development packages and install the locked Node dependencies.
2. Build the frontend assets with `npm run build`.
3. Run database migrations with `php artisan migrate --force`.
4. On first setup, run `php artisan db:seed --force` after the admin environment values are configured. Seed again only when you intend to synchronize the configured admin account.
5. Run `php artisan storage:link` for public vehicle photos.
6. Ensure `storage/` and `bootstrap/cache/` are writable by the application user. Back up the database and persistent `storage/app/private` and `storage/app/public` data. Keep private documents and receipts outside the web root.

## Scheduled reservation transitions

The application expires unpaid approvals and marks eligible no-shows through Laravel's scheduler. Configure one scheduler host to run this every minute:

```cron
* * * * * cd /path/to/drivent && php artisan schedule:run >> /dev/null 2>&1
```

Keep the scheduler host's cache available for the overlap lock. Do not run independent schedulers on several hosts unless they share an atomic-lock-capable cache and are configured for single-server scheduling.

## Before accepting bookings

- Confirm login, email verification, password reset, and staff account verification emails arrive.
- Confirm customers can upload private reservation documents and staff can access them through authorized application routes only.
- Confirm a scheduled run executes from the host scheduler and that public vehicle photos load through the storage link.
- Verify production backups, restore procedures, HTTPS, and `APP_DEBUG=false`.
