# Mass Tracker — Setup & Vercel Deployment Guide

Mass Tracker is a local-first, cloud-synced strength, cardio, body composition, nutrition, and progress photo web app built with **Next.js (App Router)**, **Tailwind CSS**, **Recharts**, and **Supabase**.

Even before configuring Supabase, Mass Tracker works immediately in **Offline / Local-First Mode** (persisting all workouts, cardio logs, body composition metrics, nutrition logs, and progress photos in IndexedDB + `localStorage`). Connecting Supabase enables permanent cloud PostgreSQL persistence, private photo storage, and live cross-device sync between your desktop and phone.

---

## 1. Create Your Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and click **New Project**.
2. Choose a project name (e.g. `mass-tracker`), set a strong database password, and select a region close to you.
3. Wait ~1–2 minutes for provisioning to finish.

---

## 2. Run the SQL Schema & Storage Migration

1. In your Supabase Dashboard, open **SQL Editor** from the left sidebar and click **New Query**.
2. Copy the entire contents of `supabase/migrations/001_initial_schema.sql` from this repository and paste it into the SQL Editor.
3. Click **Run** (`Ctrl+Enter` / `Cmd+Enter`).
4. Verify in **Table Editor** that all 6 tables were created with **RLS Enabled**:
   - `workout_splits`
   - `exercises`
   - `workout_logs`
   - `cardio_logs`
   - `body_comp_logs`
   - `progress_photos`
5. Verify in **Storage** that the private `progress-photos` bucket exists.

---

## 3. Configure Authentication

1. In Supabase Dashboard, go to **Authentication → Providers → Email**.
2. Ensure **Email** provider is enabled.
3. (Optional for faster testing) Under **Authentication → Providers → Email**, you can toggle **Confirm email** off if you want instant sign-up, or keep it on for production security.
4. Under **Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (e.g. `https://mass-tracker.vercel.app`) or `http://localhost:3000` during local dev.
   - Add both `http://localhost:3000/**` and `https://your-app.vercel.app/**` to **Redirect URLs**.

---

## 4. Configure Local Environment Variables

1. In Supabase Dashboard, open **Project Settings → API**.
2. Copy your **Project URL** and **anon public key**.
3. Open `.env.local` in the project root and replace the placeholders:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key-here
```

4. Run locally:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 5. Deploy to Vercel (for Desktop & Phone Access)

1. Push this repository to **GitHub**, **GitLab**, or **Bitbucket** (make sure `.env.local` is not committed — it is already listed in `.gitignore`).
2. Go to [vercel.com](https://vercel.com) and click **Add New → Project**.
3. Import your `mass-tracker` repository.
4. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon public key
5. Click **Deploy**.
6. Once deployed, copy your live `https://...vercel.app` URL and add it to **Supabase → Authentication → URL Configuration → Redirect URLs**.

---

## 6. Install as a Native App (PWA) on iPhone & Android

### iPhone (Safari)
1. Open your live Vercel URL in **Safari**.
2. Tap the **Share** button (`□↑`) at the bottom of the screen.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. Mass Tracker now opens full-screen from your Home Screen.

### Android (Chrome)
1. Open your live Vercel URL in **Chrome**.
2. Tap the **⋮ Menu** in the top-right corner and select **Install app** (or **Add to Home screen**).
3. Launch Mass Tracker from your app drawer or Home Screen.

---

## 7. Zero-Data-Loss Backups

- Open the **Sync & Backup** panel (cloud icon in the top bar) at any time to:
  - Sign in / sync with Supabase across devices
  - Inspect pending offline sync items
  - Click **Export Full Backup (JSON)** to download a complete portable snapshot of your entire history (including progress photos)
  - Click **Restore Backup** to import any previously exported `.json` backup
