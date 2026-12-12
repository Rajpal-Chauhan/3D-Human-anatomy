# VR Human Anatomy Learning System

A browser-based 3D anatomy learning prototype built with Vite, JavaScript, Three.js, Flask and SQLite.

## Features
- Interactive 3D anatomical model with orbit/rotation and zoom controls
- Reset view and automatic rotation controls
- Clickable named model structures with an anatomy information panel
- Body-systems overview page
- Short anatomy knowledge quiz with score and feedback
- Flask REST API for anatomy records and quiz questions
- SQLite database created and seeded automatically when the backend starts

## Technology
- Frontend: HTML, CSS, JavaScript, Vite
- 3D rendering: Three.js
- Anatomy model package: `open-anatomy-3d`
- Backend: Python Flask and Flask-CORS
- Database: SQLite

## Run on macOS

### 1. Start the backend
Open Terminal in this project folder:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

The API runs at `http://127.0.0.1:5000`. The database file `backend/anatomy.db` is created automatically on first start.

### 2. Start the frontend
Open a second Terminal window in the project folder:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## API endpoints
- `GET /api/health` — backend health check
- `GET /api/organs` — list anatomy records
- `GET /api/organs/<organ_id>` — one anatomy record
- `GET /api/quiz` — quiz questions

## 3D model and internet requirement
The model is loaded by the browser through the `open-anatomy-3d` package and its model URL hosted via jsDelivr. Internet access is required when the model is fetched. The model is not stored as a separate GLB file in this ZIP. If the model does not appear, check the browser console and internet connection.

The model source is Open Anatomy 3D by MervinR07. The package code is MIT-licensed; the 3D models are stated by the project to be CC BY 4.0 and require attribution. Keep the model credit visible and verify the current attribution terms before redistribution or academic submission: https://github.com/MervinR07/open-anatomy-3d

## Project scope and limitations
This is currently a desktop/browser-based interactive 3D prototype. It is not yet a fully immersive headset VR application. WebXR headset support, controller interaction, expanded anatomy records, instructor-reviewed descriptions and formal learner evaluation are future work. The application is an educational visualisation aid, not a diagnostic or clinical tool.
