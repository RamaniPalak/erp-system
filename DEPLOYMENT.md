# Deployment Guide (Free Tier: Render + Vercel)

This covers deploying the whole stack for $0/month, per the project's
zero-cost constraint. Do this in order - the backend needs to exist before
the frontend can point at it.

## 1. Database (Neon or Supabase)

If you haven't already, create a free Postgres instance and run the DDL
from Task 1 (or let the models create the schema - see backend README).
Copy the connection string; you'll need it in step 2.

## 2. Backend → Render

**Option A - Blueprint (recommended):** this repo includes `render.yaml`
at the root.
1. Render dashboard → New → Blueprint → connect `RamaniPalak/erp-system`
2. Render reads `render.yaml` and proposes the `erp-backend` service
3. When prompted, fill in the two secret env vars it can't infer:
   - `DATABASE_URL` - your Neon/Supabase connection string
   - `JWT_SECRET_KEY` - generate with `python3 -c "import secrets; print(secrets.token_hex(32))"`
4. Deploy. Note the resulting URL, e.g. `https://erp-backend-xxxx.onrender.com`

**Option B - manual:** New → Web Service → connect the repo → Root
Directory: `.` (repo root) → Build Command `pip install -r
requirements.txt` → Start Command `uvicorn app.main:app --host 0.0.0.0
--port $PORT` → add the same env vars as above manually.

**Free tier note:** the service spins down after 15 minutes of
inactivity. The first request after idling takes ~30-50s while it wakes
up - this is expected, not a bug.

Verify it's live: `curl https://<your-render-url>/health` should return
`{"status":"healthy"}`.

## 3. Frontend → Vercel

1. Vercel dashboard → Add New → Project → import `RamaniPalak/erp-system`
2. **Root Directory:** set this to `frontend` (critical - this is a
   monorepo, Vercel needs to know the frontend isn't at the repo root)
3. Framework preset should auto-detect as Vite; build command and output
   directory are also defined in `frontend/vercel.json`, so defaults work
4. Add environment variable:
   - `VITE_API_URL` = your Render backend URL from step 2 (no trailing slash)
5. Deploy. Note the resulting URL, e.g. `https://erp-system-xxxx.vercel.app`

## 4. Connect them: update CORS

Go back to Render → your service → Environment → update `CORS_ORIGINS` to
include your real Vercel URL, e.g.:
```
CORS_ORIGINS=https://erp-system-xxxx.vercel.app
```
Save - Render will redeploy automatically. Without this step, the
frontend's requests will be blocked by the browser with a CORS error even
though the API itself is reachable.

**Important if your service is "Blueprint managed"** (check the label
next to your service name in Render): `render.yaml` marks `CORS_ORIGINS`
as `sync: false`, which tells Render not to touch this value on future
deploys. If you ever see `CORS_ORIGINS` mysteriously reset to
`http://localhost:5173` after a deploy, check that `sync: false` is still
present in `render.yaml` on `main` - an earlier version of this file
didn't have it, which caused exactly that: every push silently reset the
dashboard value back to the placeholder.

## 5. Smoke test the deployed stack

1. Visit your Vercel URL
2. Register a user (first one should probably be `role: ADMIN` - there's
   no separate admin-invite flow yet, registration is open)
3. Log in, create a product, create a customer, place an order
4. Confirm the order total and stock decrement are correct

If step 3 fails with a network error, it's almost always the CORS step
above, or `VITE_API_URL` pointing at the wrong backend URL.

## CI

`.github/workflows/ci.yml` runs on every push and PR: it verifies the
backend's FastAPI app and all routers still import cleanly, and that the
frontend still type-checks and builds. Deployment is separate and manual
(via Render/Vercel's dashboards or Git integration) - CI here is a safety
net, not a deploy pipeline, to stay on free tiers with no added
infrastructure.
