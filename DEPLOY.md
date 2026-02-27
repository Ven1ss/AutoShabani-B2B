# How to put this project live online

Follow these steps to deploy your Vite + React app so it’s accessible on the internet.

---

## 1. Get your code on GitHub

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

## 2. Deploy on Render (Web Service)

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

## 3. If you used Static Site on Render instead

If you created a **Static Site** (not Web Service):

- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- Add the same **Environment Variables** as above (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
- For client-side routing (React Router), add a **Redirect/Rewrite**:
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Type:** Rewrite

---

## 4. After you’re live

- **Updates:** Push to `main` (or your connected branch); Render will redeploy automatically if auto-deploy is on.
- **Supabase:** Your Supabase project is already in the cloud; the app just needs the URL and anon key in Render’s environment variables.
- **Custom domain (optional):** In Render, open your service → **Settings** → **Custom Domain** and follow the steps to use your own domain.

---

## 5. Quick checklist

- [ ] Code pushed to GitHub
- [ ] Render Web Service created and connected to the repo
- [ ] Build command: `npm install && npm run build`
- [ ] Start command: `npm start`
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set in Render
- [ ] Deploy finished and status is **Live**
- [ ] Opened the live URL in the browser

If the app shows “Application exited early,” double-check the Build and Start commands and that both Supabase env vars are set. The `start` script in `package.json` is already set up for Render.
