<<<<<<< HEAD
# StudyFlow — Multi-Folder Full-Stack Study Tracker (JavaScript)

StudyFlow is separated into three plain-JavaScript folders sharing a unified data model and PostgreSQL sync:

```
Study tracker/
├── backend/       # Node.js + Express + PostgreSQL (pg) REST API (.js)
├── web-frontend/  # React.js + Vite Web App (.jsx / .js)
└── mobile-app/    # React Native (Expo SDK 58 + Expo Router) Mobile App (.jsx / .js)
```

## How to Run

### 1. Start the Node.js + PostgreSQL Backend (`backend/`)
1. Copy `backend/.env.example` to `backend/.env` and set your PostgreSQL `DATABASE_URL` (and `PGSSL=true` for cloud Postgres like Supabase/Neon).
2. Run:
   ```powershell
   cd backend
   npm.cmd run dev
   ```
   Runs on `http://localhost:4000` and auto-creates tables from `backend/src/schema.sql`.

### 2. Start the React.js Web App (`web-frontend/`)
```powershell
cd web-frontend
npm.cmd run dev
```
Opens on `http://localhost:5173`.

### 3. Start the React Native Mobile App (`mobile-app/`)
```powershell
cd mobile-app
npm.cmd start
```
Scan the QR code with **Expo Go** on Android/iOS.
=======
# Study-Tracker
>>>>>>> 7bc23b6c0839c8447795c95c2207b59774b5fef5
