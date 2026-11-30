# 🚆 VisuRail

VisuRail is an interactive railway visualization demonstrator developed within the VESBA project.

The demonstrator provides three visual representations of railway networks, routes, and locomotive movements:

- an interactive **geographical map**
- an interactive **schematic map**
- an interactive **space-time diagram**

Visitors can explore the visualizations individually or side by side, complete a guided railway planning mission, and discover research findings on the effectiveness of different visualization approaches.

## 🧭 Explore VisuRail

The demonstrator offers three main areas:

- **Missionen (Missions):** Take on the role of a railway planner and complete a guided transport planning mission involving locomotive movements, connecting services, and disruptions.
- **Erkunden (Explore):** Freely explore the railway network, locomotive routes, and schedules using the three interactive visualizations.
- **Forschung (Research):** Discover the research behind VisuRail and the findings of the comparative visualization study.

---

## Tech Stack

- **Frontend:** React + Vite
- **Maps:** SVG-based railway networks with Panzoom
- **Space-time diagram:** D3.js + Observable Runtime
- **Styling:** SCSS
- **Production web server (Docker):** nginx
- **Deployment:** Docker Compose or static web hosting

The application runs entirely client-side and does not require a backend, database, or external data API.

---

## ✨ Features

- Interactive geographical and schematic railway maps
- Interactive space-time diagram
- Single and side-by-side visualization modes
- Interactive locomotive list
- Synchronized route selection and highlighting across visualizations
- Dynamic locomotive positions on the maps
- Interactive time axes and playback
- Guided railway planning mission
- Task-specific feedback, hints, and solutions
- Free exploration of railway routes and schedules
- Presentation of research findings
- Dockerized deployment

---

## 🐳 Run with Docker

Docker provides a convenient way to run the demonstrator without manually installing Node.js or npm dependencies.

From the project root:

```bash
docker compose up --build
```

Open:

http://localhost:3000

### Get the latest changes

```bash
git pull
docker compose up --build
```

### Force a clean rebuild

```bash
docker compose down
docker compose build --no-cache
docker compose up
```

### Run detached

Start the application in the background and keep the terminal free:

```bash
docker compose up --build -d
```

View container logs:

```bash
docker compose logs -f
```

Stop the application:

```bash
docker compose down
```

---

## 💻 Development without Docker

Ensure that Node.js and npm are installed.

Install dependencies from the project root:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open:

http://localhost:5173

### Production build

Generate a production-ready build:

```bash
npm run build
```

The generated static files are stored in the `dist/` directory.

### Preview the production build

```bash
npm run preview
```

Open:

http://localhost:4173

---

## 📁 Data and Architecture

All visualization data and application logic are integrated into the frontend.

- Railway networks are rendered from locally stored SVG files.
- Locomotive positions are precomputed at five-minute intervals.
- Railway schedules, route information, and station assignments are stored in local JSON files.
- The space-time diagram is generated using a locally integrated Observable notebook.
- Mission definitions, tasks, answers, and feedback are stored locally.

No backend service or external data API is required at runtime.

---

## 🔬 Study Application

The original VisuRail study application is maintained separately on the `logging` branch.

The study compares an interactive railway map and an interactive space-time diagram with respect to their effectiveness in supporting railway planning tasks.

The study application includes randomized experimental conditions, training tasks, questionnaires, and automatic interaction and study-event logging.

Unlike the study application, the standalone demonstrator does not collect participant data or record study events.

---

## 📄 License

MIT