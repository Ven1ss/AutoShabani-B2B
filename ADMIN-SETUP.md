# How to create an admin account

## Pending Approvals flow (recommended)

So that **Admin → Pending Approvals** shows new signups and you can Approve/Reject from there:

1. [Supabase Dashboard](https://supabase.com/dashboard) → your project → **SQL Editor**.
2. Run `supabase/migrations/20260326300000_fix_registration_notifications.sql` from this repo (this supersedes the older pending-signups migration and fixes email + in-app alerts).

After that, every new registration gets `status = 'pending'`, appears in **Admin → Miratime në Pritje (Pending Approvals)**, and you can click **Approve** or **Reject**. Approved users can then log in.

---

## Registration notifications (email + in-app)

New signups notify admins by **email** (Resend) and by an **in-app toast** when you are on the Admin panel.

### 1. Run the migration

In **SQL Editor**, run:

`supabase/migrations/20260326300000_fix_registration_notifications.sql`

### 2. Store secrets in Supabase Vault (required for email from DB trigger)

**Do not use `ALTER DATABASE`** — hosted Supabase returns `permission denied` for `app.settings.*`.

Instead use **Vault**:

#### Option A: Dashboard (easiest)

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → your project.
2. Go to **Project Settings** → **Vault** (under **Configuration**, or **Integrations → Vault** depending on UI).
3. Click **Add new secret** and create **two** secrets:

| Secret name (exact) | Secret value |
|---------------------|--------------|
| `supabase_project_url` | Your Project URL from **Settings → API**, e.g. `https://nsopdxazbjcopajcylwq.supabase.co` |
| `service_role_key` | Your **service_role** key from **Settings → API** (click Reveal) |

#### Option B: SQL Editor

Run once (replace the values):

```sql
SELECT vault.create_secret(
  'https://nsopdxazbjcopajcylwq.supabase.co',
  'supabase_project_url',
  'Project URL for registration email trigger'
);

SELECT vault.create_secret(
  'PASTE_YOUR_SERVICE_ROLE_KEY_HERE',
  'service_role_key',
  'Service role key for registration email trigger'
);
```

Verify secrets exist:

```sql
SELECT name FROM vault.secrets
WHERE name IN ('supabase_project_url', 'service_role_key');
```

### 2b. Run the Vault migration

In **SQL Editor**, also run:

`supabase/migrations/20260326400000_registration_notifications_vault.sql`

This updates the signup trigger to read secrets from Vault instead of database settings.

The **service_role** key is secret — never commit it to Git.

### 3. Edge function secrets

In **Supabase → Edge Functions → send-registration-notification → Secrets**, set:

| Secret | Purpose |
|--------|---------|
| `RESEND_API_KEY` | Your Resend API key |
| `ADMIN_EMAIL` | Your inbox (also receives mail if no admin profile emails exist) |

Redeploy the function after updating code or secrets:

```bash
supabase functions deploy send-registration-notification
```

### 4. Verify

```sql
-- Recent signups should show status = pending
SELECT email, company_name, status, created_at
FROM public.profiles
ORDER BY created_at DESC
LIMIT 5;

-- DB settings should not be empty
SHOW app.settings.supabase_url;
```

Check **Edge Functions → send-registration-notification → Logs** if email still fails. On Resend’s free tier, `onboarding@resend.dev` may only deliver to the email you used to sign up for Resend until you verify your own domain.

**Do not re-apply** `20260227000000_auto_approve_signups.sql` — it auto-approves users and disables the pending approval flow.

---

Your app uses **Supabase** for auth. Admin access is controlled by:

1. **Profile status** – must be `approved` (in `profiles.status`)
2. **Admin role** – must have a row in `user_roles` with `role = 'admin'`

Use one of the two options below. Do this in the **Supabase project** that your app uses (the one in your `.env`: `ojfwdbeiorfazjheaeth`).

---

## Option A: New account (recommended if you can’t use the old one)

### Step 1: Sign up in the app

1. Open your app (local or Vercel).
2. Go to **Sign up** and create a new account (email + password).
3. After signup you’ll be “pending approval” – that’s normal.

### Step 2: Approve the user and make them admin in Supabase

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) and open your project.
2. **Authentication → Users**  
   Find the user you just created and copy their **User UID** (e.g. `a1b2c3d4-...`).
3. **Table Editor → `profiles`**  
   - Find the row where **id** = that User UID.  
   - Set **status** to `approved` and save.
4. **Table Editor → `user_roles`**  
   - Click **Insert row**.  
   - **user_id**: paste the same User UID.  
   - **role**: select `admin`.  
   - Save.

### Step 3: Use the new admin account

1. In the app, log in with that email and password.
2. You should see **Admin** in the menu and be able to open `/admin`.

---

## Option B: Use an existing account (you already have a user)

### Step 1: Get the user’s ID

1. [Supabase Dashboard](https://supabase.com/dashboard) → your project.
2. **Authentication → Users**  
   Find the user (by email) and copy their **User UID**.

### Step 2: Approve and make admin (SQL)

1. In the dashboard go to **SQL Editor**.
2. Run this (replace `YOUR_USER_UID` with the real UUID):

```sql
-- Approve the user (if they have a profile)
UPDATE public.profiles
SET status = 'approved'
WHERE id = 'YOUR_USER_UID';

-- Give admin role (run even if you’re not sure they have a profile yet)
INSERT INTO public.user_roles (user_id, role)
VALUES ('YOUR_USER_UID', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;
```

### Step 3: Reset password (if they can’t log in)

1. **Authentication → Users** → open that user.
2. Click **⋯** → **Send password recovery** (they’ll get an email to set a new password),  
   **or** set a new password manually if the dashboard allows it.

Then they log in with that email and the new password; they’ll have admin access.

---

## Quick checklist

- [ ] User exists under **Authentication → Users** (copy their UID).
- [ ] In **profiles**, that user has **status** = `approved`.
- [ ] In **user_roles**, there is a row with that **user_id** and **role** = `admin`.
- [ ] They can log in (reset password from Auth → Users if needed).

After that, the app will treat them as admin and show the Admin panel.
