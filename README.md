# VR Human Anatomy Learning System

An interactive, browser-based 3D anatomy learning prototype built with Vite, JavaScript, Three.js, Flask and SQLite.

## Live application

- **Frontend:** https://vr-human-anatomy.vercel.app
- **Backend API:** https://vr-human-anatomy-api.onrender.com
- **API health endpoint:** https://vr-human-anatomy-api.onrender.com/api/health

Open the frontend link in a modern browser. The 3D anatomy model is downloaded at runtime, so the browser needs an internet connection.

## Features

- Explore a full-body 3D anatomy reference model with translucent skin and color-coded internal systems.
- Switch between male and female anatomy models.
- Rotate, zoom, pan and reset the 3D view.
- Toggle skin, muscles, skeleton, joints, organs, vessels and nerves independently.
- Search and select entries in the anatomy structure catalog.
- View structure names, system classifications and available learning descriptions.
- Browse introductory body-system summaries.
- Take a multiple-choice anatomy quiz with scores and explanations.
- Flask REST API for anatomy records and quiz questions.

## Technology

- **Frontend:** HTML, CSS, JavaScript, Vite
- **3D rendering:** Three.js, GLTFLoader and OrbitControls
- **Anatomy model package:** `open-anatomy-3d` (male and female reference models, structure catalog and anatomical layer groups)
- **Backend:** Python, Flask, Flask-CORS and Gunicorn
- **Database:** SQLite
- **Hosting:** Vercel (frontend) and Render (backend)

## Project structure

```
.
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── Procfile
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── src/
│       ├── anatomy.js
│       ├── main.js
│       └── style.css
└── render.yaml
```

## Run locally on macOS

### 1. Start the backend

Open Terminal in the project folder:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

The API runs at `http://127.0.0.1:5000`.

### 2. Start the frontend

Open a second Terminal window in the project folder:

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL printed in the terminal, usually `http://localhost:5173`.

For local development, the frontend defaults to `http://127.0.0.1:5000`. For a hosted frontend, Vercel uses the `VITE_API_URL` environment variable to connect to the Render API.

## API endpoints

- `GET /api/health` — backend health information
- `GET /api/organs` — list anatomy records
- `GET /api/organs/<organ_id>` — get one anatomy record
- `GET /api/quiz` — quiz questions

## Deployment configuration

The frontend is deployed from the `frontend` Vite app to Vercel. Its `VITE_API_URL` environment variable points to the Render backend.

The Flask backend is deployed on Render from the `backend` directory. The repository also includes a `render.yaml` Blueprint configuration for reference.

## Model behavior and important limitations

- The initial view displays translucent skin, skeleton, joints, organs, vessels and nerves. The muscles layer starts hidden but can be enabled.
- The body models and structure catalog come from `open-anatomy-3d`; the anatomy catalog provides selectable labels and system categories. Detailed educational descriptions are currently provided for selected major organs, while other structures use broader system-level descriptions.
- This is currently a browser-based interactive 3D application; it is **not yet a headset-based immersive VR/WebXR experience**.
- The anatomy model is fetched at runtime from the `open-anatomy-3d` package distribution on jsDelivr. An internet connection is required for the model to load.
- The backend creates and seeds an SQLite database at startup. Render's default filesystem for a free web service is not intended as durable storage; do not rely on it for persistent user data.
- A free Render service can spin down while idle, so the first backend request after inactivity may take longer.
- The application is an educational visualisation aid, not a diagnostic or clinical tool.

## 3D model attribution

The anatomy model is loaded from the `open-anatomy-3d` package by MervinR07. The project's documentation states that its anatomy assets are licensed under CC BY 4.0 and that attribution is required. The application displays the model credit in the interface.

Source and license information: https://github.com/MervinR07/open-anatomy-3d

## License

No separate license for this project has been added yet. Third-party model and package assets retain their own licenses and attribution requirements.
