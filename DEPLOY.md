# How to put this project live online

Follow these steps to deploy your Vite + React app so it’s accessible on the internet.

---

## 1. Local setup (env vars)

- Copy `.env.example` to `.env` and fill in your Supabase URL and anon key (or use the existing `.env` if already set).
- Get values from: [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Settings** → **API** (Project URL + anon public key).

---

## 2. Sync your Cursor changes to GitHub

- **One command:** From the project folder run `npm run sync-git`. This stages all changes, commits (if any), and pushes to GitHub. `.env` is not committed (it’s in `.gitignore`).
- **Auto-push after every commit:** Run once: `npm run install-push-hook`. After that, every time you commit (from Cursor or terminal), it will automatically push to GitHub.

---

## 3. Get your code on GitHub

1. Open [github.com](https://github.com) and sign in.
2. Click **New repository**. Name it (e.g. `auto-shabani-b2b`), leave other options default, then **Create repository**.
3. In your project folder, run (if you haven’t already):
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git add .
   git commit -m "Ready for deploy"
   git push -u origin main
   ```
   Replace `YOUR_USERNAME` and `YOUR_REPO_NAME` with your GitHub username and repo name.

---

## 4. Deploy on Vercel (recommended)


1. Go to [vercel.com](https://vercel.com) and sign in (e.g. with GitHub).
2. **New** → **Project** → import your GitHub repo (e.g. `Ven1ss/AutoShabani-B2B`).
3. **Application Preset:** leave as **Vite**. **Root Directory:** `./`.
4. **Environment Variables** (expand and add **before** deploying):
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your Supabase anon/public key  
   (Same values as in your local `.env`. Add to Production and optionally Preview.)
5. **Build and Output:** leave defaults (Build: `npm run build`, Output: `dist`).
6. Click **Deploy**. The site will be at `your-project.vercel.app`.
7. **SPA routing:** `vercel.json` is already in the repo so routes like `/signup` work; no extra config needed.

If the build fails with exit code 1, check the build log on Vercel and ensure both env vars are set, then **Redeploy**.

---

## 5. Deploy on Render (Web Service)

Your project already has a `start` script and `serve` for Render.

1. Go to [render.com](https://render.com) and sign up / log in.
2. Click **Dashboard** → **New** → **Web Service**.
3. Connect your GitHub account and select the repository for this project.
4. Configure the service:
   - **Name:** e.g. `auto-shabani-b2b`
   - **Region:** choose one close to you or your users
   - **Branch:** `main` (or the branch you push to)
   - **Runtime:** `Node`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Instance type:** Free (or paid if you prefer)
5. Add environment variables (required for Supabase):
   - Click **Environment** (or **Environment Variables**).
   - Add:
     - **Key:** `VITE_SUPABASE_URL`  
       **Value:** your Supabase project URL (from [Supabase Dashboard](https://supabase.com/dashboard) → your project → Settings → API).
   - Add:
     - **Key:** `VITE_SUPABASE_PUBLISHABLE_KEY`  
       **Value:** your Supabase **anon/public** key (same place in API settings).
   - Use the same values you have in your local `.env` (never commit `.env` to Git).
6. Click **Create Web Service**. Render will build and deploy. Wait until the status is **Live**.
7. Open the URL Render gives you (e.g. `https://your-service-name.onrender.com`). Your app is now live.

---

## 6. If you used Static Site on Render instead

If you created a **Static Site** (not Web Service):

- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- Add the same **Environment Variables** as above (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
- For client-side routing (React Router), add a **Redirect/Rewrite**:
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Type:** Rewrite

---

## 7. Supabase password reset URLs (required)

Forgot-password emails redirect users back to `/auth`. In [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Authentication** → **URL Configuration**:

- **Site URL:** your production URL (e.g. `https://your-app.vercel.app`)
- **Redirect URLs** (add each line):
  - `https://your-app.vercel.app/auth`
  - `http://localhost:8080/auth`

Without `/auth` in Redirect URLs, reset links from email will not work on the live site.

---

## 8. After you’re live

- **Updates:** Push to `main` (or your connected branch); Render will redeploy automatically if auto-deploy is on.
- **Supabase:** Your Supabase project is already in the cloud; the app just needs the URL and anon key in Render’s environment variables.
- **Custom domain (optional):** In Render, open your service → **Settings** → **Custom Domain** and follow the steps to use your own domain.

---

## 9. Quick checklist

- [ ] Supabase Redirect URLs include `https://your-domain/auth` and `http://localhost:8080/auth`
- [ ] Render Web Service created and connected to the repo
- [ ] Build command: `npm install && npm run build`
- [ ] Start command: `npm start`
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set in Render
- [ ] Deploy finished and status is **Live**
- [ ] Opened the live URL in the browser

If the app shows “Application exited early,” double-check the Build and Start commands and that both Supabase env vars are set. The `start` script in `package.json` is already set up for Render.
