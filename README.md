# Travel-Duo — Cinematic 3D Travel Map & Reel Studio (MERN)

Create animated 3D travel map videos & Reels from your journeys — complete with real highway routing, 3D great-circle flight arcs, banking vehicles with altitude shadows, live telemetry HUD, photo Polaroid memory popups, auto-generated Trip Recap outro cards, royalty-free soundtrack synthesis, and one-click HD Reel export.

## Stack
- **MongoDB + Mongoose** — Users, cloud-saved Trips, shareable slugs, Travel Passport stats
- **Express 5 + Node.js** — Auth (JWT + bcrypt), Trips CRUD, Multer photo uploads, Photon geocoding & OSRM real road routing proxy
- **React + Vite + Tailwind CSS + Zustand** — Dark glassmorphic studio UI
- **MapLibre GL JS + HTML5 Canvas Compositor + MediaRecorder + Web Audio API** — 3D Globe, 3D Alpine DEM Terrain, 5 free map themes, 60fps animation engine & browser-native Reel recording

## Quick Start

### 1. Backend
Ensure `backend/.env` contains your `MONGO_URI` (see `backend/.env.example`):
```bash
cd backend
npm run dev
```
Runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm run dev
```
Runs on `http://localhost:5173` (automatically proxies `/api` and `/uploads` to the backend).
