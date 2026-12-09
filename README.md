# ADNE · Administrador de Notas de Estudiantes

ADNE is a web application available in Spanish, English, Simplified Chinese, and Portuguese for organizing academic terms, degree programs, study plans, courses, assessments, and weekly class timetables. Students can track their progress, estimate the grade they need to pass, and export both a term report and a weekly timetable. Archived terms keep their courses, assessments, and calendar tasks available in a read-only history.

| Resource | Link |
| --- | --- |
| Web app | [ADNE on GitHub Pages](https://danielgomezso.github.io/adne/) |
| Interactive API documentation | [Swagger UI on Render](https://adne-api-t7l1.onrender.com/swagger-ui.html) |
| API status | [Health endpoint on Render](https://adne-api-t7l1.onrender.com/api/health) |

Si te gustó o te resultó útil este proyecto, agradecería mucho que le des una estrella (⭐) en GitHub.

## Contributors and author

**Daniel Gómez Solano** is the owner and lead developer of ADNE and a student of Informática Empresarial at the Universidad de Costa Rica (UCR). The **Contributors** section of Settings shows his author card and links to the portfolio and project source code. [Daniel Gómez Solano's portfolio](https://danielgomezso.github.io/portafolio/)

## Demo account

On the sign-in screen, select the demo account button or enter these public credentials.

| Field | Value |
| --- | --- |
| Student ID | `DEMO-001` |
| Password | `AdneDemo2026!` |

Each demo session creates a temporary copy of the sample data, including annotated assessments, three non-academic tasks, and two important documents, so you can try the app and make changes during that session.

## Features

- The **dashboard** calendar marks public holidays, assessments, term boundaries, ungraded coursework, and non-academic tasks. Select any day to see courses, results, assessment notes, and personal task descriptions. Use **+ → Academic** to open Courses or **+ → Non-academic** to create a personal task on an editable date. Edit and delete personal tasks in the daily view, including outside a term. The dashboard also exports term reports and archives completed terms.
- The **focus timer** at the bottom of the dashboard offers 25/5, 50/10, and 90/15 minute presets plus custom focus and break lengths and rounds. Take a break at any time, add one minute to the current break, and use the shared sound preference to mute end-of-block alerts.
- The **Settings** gear on the sign-in screen and signed-in navigation selects the light or dark theme, an optional local-time schedule, and one of the four interface languages. Theme and language preferences are saved in the browser.
- **Sign-in** features a walking ADNE dinosaur that follows the browser’s reduced-motion preference.
- **Degree programs and study plans** let you manage multiple programs, save notes, and link to an external study plan. Courses are grouped by active or archived term.
- **Important documents** in Degree Programs saves links, notes, study plans, and regulations to your account. Expand the section to search, create, edit, delete, copy, or open a saved link.
- **Courses and grades** let you define grading categories and weights, enter assessment results as points, a percentage, or a grade out of 100, save optional multiline instructions up to 1,000 characters, and track weighted progress in each course.
- The **term report** uses jsPDF in the browser and includes courses, grading categories, assessments, dates, and points earned and possible.
- The **university timetable generator** (Generador de Horarios, `/schedule`) uses the recommended UCR format of 50-minute blocks from Monday to Saturday, from `07:00–07:50` through `21:00–21:50`. Add, edit, or remove a class using a free-text name or an active ADNE course, an optional course code and classroom or lab, one or more days, a start and end block, and a card color. It flags overlaps on shared days and saves the timetable to the student account. The export preview pre-fills the student's name and ID from the profile and offers registered degrees or a custom value. The heading is editable for export. Download a high-resolution PNG or a single landscape A4 PDF generated with jsPDF.
- **My Profile** (`/profile`) manages account data, the shared university student number / ID field, the default passing grade, and the confirmed reset of academic data and preferences. Its **Pausa Activa — Mini-juegos** section includes **Dino Runner** on HTML5 `<canvas>` with manual start and a personal best stored per student in the browser, plus **Gato** (Tic-Tac-Toe) and **4 en Raya** (Connect Four) for two players on the same device with session scores.

For a category with a fixed number of assessments, each assessment receives the category weight divided by the expected count. When the count is left open, the category weight is split among all recorded assessments, including those awaiting a grade. Adding or removing an assessment in an open-count category recalculates the weights. The cumulative grade is the sum of weighted scores, and the graded percentage is the sum of the weights of assessments that already have a grade.

## Web routes

| Route | Access | View |
| --- | --- | --- |
| `/login` | Guest | Sign-in, demo account, settings, and walking dinosaur |
| `/register` | Guest | Account registration |
| `/dashboard` | Signed in | Calendar with daily detail and personal tasks, academic terms, term report, and focus timer |
| `/careers` | Signed in | Degree programs, study plans, and important documents |
| `/courses` | Signed in | Courses, grading categories, and assessments |
| `/schedule` | Signed in | Weekly timetable generator with PNG and PDF export |
| `/profile` | Signed in | Profile, account preferences, and Pausa Activa |

## Technology stack and architecture

| Layer | Technology |
| --- | --- |
| Frontend | Angular 22, TypeScript, RxJS, Tailwind CSS, Chart.js, HTML5 Canvas, jsPDF, and Vitest |
| Backend | Java 21, Spring Boot, Spring Security with JWT, Spring Data JPA, JDBC, and OpenAPI |
| Database | PostgreSQL on Supabase with Flyway migrations |
| Deployment | GitHub Actions and GitHub Pages for the frontend, Docker and Render for the API |

```mermaid
flowchart LR
    Student["Student"] --> Web["Angular · GitHub Pages"]
    Web -->|"HTTPS · JSON · JWT"| Api["Spring Boot · Render"]
    Api -->|"JDBC · TLS"| Database[("PostgreSQL · Supabase")]
    Api -->|"Versioned migrations"| Flyway["Flyway"]
    Flyway --> Database
    Web -->|"Preferences and Dino best"| Storage["Browser localStorage"]
    Web -->|"Browser-rendered export"| Report["Term PDF · timetable PNG and PDF"]
    Actions["GitHub Actions · keep-alive"] -->|"GET /api/health"| Api
```

The timetable reads the authenticated profile, registered degrees, and active courses through the API. Timetable entries and important documents belong to the student account, and the Dino Runner personal best is stored in the browser per student. The board games and their scores run in the profile view for the current session.

The JWT-protected `/api/documents` collection supports listing and creation. `/api/documents/{id}` supports reading, updating, and deleting a document owned by the authenticated student. Flyway migration V6 creates the table and seeds the demo documents. Existing accounts retain their sign-in identifiers.

The JWT-protected `/api/non-academic-tasks` collection supports listing and creation. `/api/non-academic-tasks/{id}` supports reading, updating, and deleting an owned task. Each task has a date, a required title, an optional multiline description of up to 2,000 characters, and timestamps. The existing assessment and term-calendar endpoints expose the optional `notes` field. Flyway migrations V7–V9 add the notes column, create the task table, and seed both features for the demo account.

## Repository layout

| Directory | Contents |
| --- | --- |
| [`adne-frontend/`](adne-frontend/) | Web app, visual identity, and interface tests |
| [`adne-backend/`](adne-backend/) | REST API, authentication, academic rules, and Flyway migrations |
| [`database/`](database/) | [SQL schema](database/01_schema.sql), [demo account data](database/02_seed_demo.sql), and the ERD in [Mermaid](database/erd.md), [SVG](database/erd.svg), and [high-resolution PNG](database/erd.png) |
| [`docs/`](docs/) | Technical architecture and illustrated module reference in [Spanish](docs/ADNE_Documentacion_Tecnica_ES.pdf) and [English](docs/ADNE_Technical_Documentation_EN.pdf) |

## Run locally

You need Git, JDK 21, Node.js 26 with npm, and PostgreSQL. The steps below use Docker to start PostgreSQL and the repository's Maven wrapper to run the backend.

1. Clone the repository and start the database.

   ```sh
   git clone https://github.com/danielgomezso/adne.git
   cd adne
   docker run --name adne-postgres -e POSTGRES_DB=adne -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=adne-local -p 127.0.0.1:5432:5432 -d postgres:16
   ```

2. Copy [`.env.example`](.env.example) to `.env` in the repository root. Use `cp .env.example .env` in Bash or `Copy-Item .env.example .env` in PowerShell. Set `DB_PASSWORD=adne-local` and set `JWT_SECRET` to a private random value of at least 32 bytes. You can generate one with `openssl rand -hex 32`. If you use a different PostgreSQL instance, adjust `DB_URL` and `DB_USER` as well.

3. Start the backend from the repository root.

   ```sh
   cd adne-backend
   ./mvnw spring-boot:run
   ```

   In PowerShell, run `.\mvnw.cmd spring-boot:run` from `adne-backend`. On startup, Flyway creates the schema and loads the demo data. The API documentation is available at [localhost:8080](http://localhost:8080/swagger-ui.html).

4. Open another terminal in the repository root, then install and start the frontend.

   ```sh
   cd adne-frontend
   npm ci
   npm start
   ```

   Open [localhost:4200](http://localhost:4200). To verify the frontend, run `npm test` and `npm run build` from `adne-frontend`. To test the backend, run `./mvnw test` from `adne-backend`, or `.\mvnw.cmd test` in PowerShell.

### In-memory demo

For a disposable demo with H2, open PowerShell in `adne-backend` and run the following. The database and any edits disappear when the process stops.

```powershell
$env:SPRING_DATASOURCE_URL = 'jdbc:h2:mem:adne;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS adne'
$env:SPRING_DATASOURCE_USERNAME = 'sa'
$env:SPRING_DATASOURCE_PASSWORD = ''
$env:SPRING_APPLICATION_JSON = '{"spring":{"flyway":{"placeholders":{"importantDocumentsAccess":"SELECT 1"}}}}'
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.useTestClasspath=true' '-Dspring-boot.run.profiles=test'
```

Start the frontend as in step 4 and use the public demo credentials above.

### Production

Changes pushed to `main` trigger the GitHub Pages workflow and the automatic API deployment configured in [`render.yaml`](render.yaml). The Pages build serves the Angular application under `/adne/` and uses its generated `404.html` for direct navigation to application routes.

The [keep-alive workflow](.github/workflows/keep-alive.yml) calls the Render health endpoint at 14:00 UTC on days 1, 6, 11, 16, 21, 26, and 31 when present. The endpoint runs `SELECT 1` in PostgreSQL and returns HTTP 503 if the database is unavailable. The workflow also supports manual runs.
