# Lumina Chat & AI — Standalone Edition

Clean standalone extraction of the **Chat App** (`js/chat-engine.js`) and **Lumina AI** (`js/lumina-ai.js` + `backend/python_core/lumina_ai_router.py`) from Lumina Edu LK v13.3, with all LMS, Syllabus, PDF Viewer, Video Player, Telegram Ingestor, C++ PDF Engine, and Admin Panel modules removed.

## What's Included
- **Frontend PWA**: `index.html`, `manifest.json`, `firebase-messaging-sw.js`, `css/style.css`, `assets/`
  - Opens directly to **Messages** (`view-messages`) with a 4-tab Liquid Glass bottom bar: **Messages**, **Lumina AI**, **Status**, **Settings**.
  - Full Chat features preserved: real-time messaging, server-timestamp ordering, typing/media live activity indicators, 9-category Emoji Picker, stickers, voice notes, 24h Status, reactions, replies, forwarding, mute/block, and Push Notifications.
  - Full Auth & Profile system preserved: Email/Password + OTP verification, Google Sign-In, Quick Account Switcher, Biometrics/PIN lock, Theme Picker (10 Liquid Glass themes + 5 accent colors), and Account Deletion.
  - `js/theme-config.js`: Lightweight theme config extracted from `syllabus-data.js`.
- **FastAPI Backend (`backend/python_core/`)**:
  - `main.py`: Cleaned standalone API (`/health`, `/api/ai/*`, `/api/v1/upload/media`, `/api/v1/notify/chat`, `/api/auth/*`, `/api/notifications/poll`).
  - `lumina_ai_router.py`: Full Lumina AI backend router.
  - `fcm_notifier.py`: Firebase Cloud Messaging push notifications.
  - `r2_storage.py`: Standalone Cloudflare R2 upload helper (no Telethon required).
  - `Dockerfile` & `requirements.txt`: Fast single-stage Python 3.11 + FFmpeg image (no C++/C build stages).
- **Edge & Email Helpers**: `edge/cloudflare-worker.js` and `google_apps_script/OtpMailer.gs`.

## Deployment
1. **Frontend (GitHub Pages / Cloudflare Pages / Vercel)**:
   - Push the root folder to a new GitHub repo and enable GitHub Pages (or Cloudflare Pages).
   - Keep `js/firebase-config.js` as-is to share your existing Lumina Firebase user base, or swap in a new Firebase project's config for a completely separate user base.
2. **Backend (Render.com)**:
   - Point Render to `backend/python_core/Dockerfile` (Docker runtime) and set your existing environment variables (`FIREBASE_DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `GEMINI_API_KEY`, `R2_ENDPOINT_URL`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_CDN_URL`).
