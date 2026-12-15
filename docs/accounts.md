# Predefined accounts and card privacy

The app has two individually named accounts with username/password login. There is no registration, recovery flow, or account-management screen. Usernames are normalized to lowercase. Passwords are bcrypt-hashed in the database; the runtime needs only `DATABASE_URL`, `DIRECT_URL`, and a strong `SESSION_SECRET`.

## Set up the accounts

1. Apply migrations to the intended database using the existing [deployment instructions](walkthrough.md#apply-a-production-migration). The account migration adds users and nullable card visibility; existing people and gifts remain shared.
2. Copy the `ACCOUNT_1_*` and `ACCOUNT_2_*` settings from `.env.example` into a gitignored local environment file. Set your names, usernames, and distinct passwords (at least 12 characters, at most 72 UTF-8 bytes).
3. For development, put these settings in `.env`, then run `npm run accounts:setup`.
4. For production, create a **gitignored** `.env.accounts.local` with the six account settings and `DATABASE_URL`/`DIRECT_URL` pointing to the production database’s direct connection. Run:

   ```bash
   node --env-file=.env.accounts.local scripts/setup-accounts.mjs
   ```

5. Deploy the application after the migration and account setup succeed. Keep the existing production `SESSION_SECRET` configured. Both people must sign in again: old shared-password sessions have no account identity and are rejected. `APP_PASSWORD` is no longer used.

There are no built-in credentials. Account passwords are only needed while running the setup script; they do not need to be added to Vercel. Store them in your password manager and keep environment files out of version control. Production data and credentials are never provisioned by a build.

## Change a password or display name

Update the appropriate setup values and rerun the script against the same database. Keep both usernames stable: setup uses them to preserve account IDs and private-card assignments. A changed password invalidates that account’s existing sessions; an unchanged password does not. The script refuses mismatched usernames rather than leaving an extra old account active. Username renaming requires an explicit database update.

## Use private cards

In the recipient editor, choose **Sdílené — oba účty** (default), **Jen já**, or the other account. The entire card and its gifts inherit this choice, including existing gifts. Choosing the other account removes the card from your view after saving. Each year’s cards have their own visibility setting.

Gifts on your private cards show the lock label **Soukromý dárek · jen pro vás** in the overview, grid, and table. Uncheck **Zobrazit soukromé osoby a dárky** next to the view tabs for a shared-only view. The dashboard’s gift count, amount spent, and planned spending follow this setting. Unassigned gifts are included in both modes.

Private cards and their gifts are omitted from the other account’s API responses and totals. Guessing an ID does not grant access to read, edit, delete, or move a hidden gift/card. Moving a gift to a shared card or making a card shared deliberately shares it. Unassigned gifts are shared. Deleting a card deletes its gifts, preventing private gifts from becoming shared orphans.

Use separate browser profiles on shared devices or log out before switching users. A tab is tied to the account that rendered it; requests from a stale tab after an account switch require sign-in again. Signing in or out notifies other tabs to clear their displayed data and return to login (when browser storage is available). Reopened tabs recheck their account-bound data. The service worker does not cache authenticated pages or API responses.

## Verification

Run `npx tsc --noEmit`, `npm run lint`, and `npm run build`. If Turbopack cannot run in the environment, `npm run build -- --webpack` verifies a production build.

The integration suite uses a real PostgreSQL database and a built production app. It requires local PostgreSQL tools (`createdb`) and a running disposable PostgreSQL server. Run:

```bash
TEST_DATABASE_URL="postgresql://test_user@127.0.0.1:55439/gift_tracker_privacy_test" npm run test:privacy
```

The runner creates the test database if needed, applies migrations, provisions two test accounts, starts the app on port 3100, and tests both accounts over HTTP. It refuses database names other than `gift_tracker_privacy_test`. Never point it at a live database. Test credentials and the session secret are confined to the test process. The runner stops the app afterward; remove the disposable database/server when finished.
