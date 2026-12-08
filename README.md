# ADNE · Administrador de Notas de Estudiantes

ADNE is a web application for organizing academic terms, degree programs, study plans, courses, and assessments. Students can track their progress in each course, estimate the grade they need to pass, and download a PDF term report. Archived terms keep their courses, assessments, and calendar tasks available in a read-only history.

| Resource | Link |
| --- | --- |
| Web app | [ADNE on GitHub Pages](https://danielgomezso.github.io/adne/) |
| Interactive API documentation | [Swagger UI on Render](https://adne-api-t7l1.onrender.com/swagger-ui.html) |
| API status | [Health endpoint on Render](https://adne-api-t7l1.onrender.com/api/health) |

Si te gustó o te resultó útil este proyecto, agradecería mucho que le des una estrella (⭐) en GitHub.

## Demo account

On the sign-in screen, select the demo account button or enter these public credentials.

| Field | Value |
| --- | --- |
| Student ID | `DEMO-001` |
| Password | `AdneDemo2026!` |

Each demo session creates a temporary copy of the sample data so you can try the app and make changes during that session.

## Features

- The **dashboard** shows a monthly calendar and the academic term dates. Select a day in the active term to add an assessment to a course and grading category, or add an ungraded task that has no effect on grades. The dashboard also lets you download the term report and archive the term.
- **Degree programs and study plans** let you manage multiple programs, save notes, and link to an external study plan. Courses are grouped by active or archived term.
- **Courses and grades** let you define grading categories and weights, enter assessment results as points, a percentage, or a grade out of 100, and track weighted progress in each course.
- The **term report** uses jsPDF in the browser and includes courses, grading categories, assessments, dates, and points earned and possible.
- The **university timetable** organizes classes in UCR-style blocks from Monday to Saturday, checks for overlapping classes, and saves the timetable locally per student. The weekly view and its editable student heading can be downloaded as a PNG or as a single landscape PDF page.
- **My Profile** includes a Dino Runner with a personal best saved in the browser and local two-player games of Tic-Tac-Toe and Connect Four.

For a category with a fixed number of assessments, each assessment receives the category weight divided by the expected count. When the count is left open, the category weight is split among all recorded assessments, including those awaiting a grade. Adding or removing an assessment in an open-count category recalculates the weights. The cumulative grade is the sum of weighted scores, and the graded percentage is the sum of the weights of assessments that already have a grade.

## Technology stack and architecture

| Layer | Technology |
| --- | --- |
| Frontend | Angular 22, TypeScript, RxJS, Tailwind CSS, Chart.js, jsPDF, and Vitest |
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
    Web -->|"Local export"| Report["PDF report · jsPDF"]
    Actions["GitHub Actions · keep-alive"] -->|"GET /api/health"| Api
```

## Repository layout

| Directory | Contents |
| --- | --- |
| [`adne-frontend/`](adne-frontend/) | Web app, visual identity, and interface tests |
| [`adne-backend/`](adne-backend/) | REST API, authentication, academic rules, and Flyway migrations |
| [`database/`](database/) | [SQL schema](database/01_schema.sql), [demo account data](database/02_seed_demo.sql), and the ERD in [Mermaid](database/erd.md), [SVG](database/erd.svg), and [high-resolution PNG](database/erd.png) |
| [`docs/`](docs/) | Technical portfolio with eight application screenshots in [Spanish](docs/ADNE_Documentacion_Tecnica_ES.pdf) and [English](docs/ADNE_Technical_Documentation_EN.pdf) |
| [`video/`](video/) | Reserved for the demo video. You can try [ADNE live](https://danielgomezso.github.io/adne/) or run it locally using the steps below. |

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
$env:DB_URL = 'jdbc:h2:mem:adne;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS adne'
$env:DB_USER = 'sa'
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.useTestClasspath=true' '-Dspring-boot.run.arguments=--spring.datasource.password='
```

Start the frontend as in step 4 and use the public demo credentials above.

### Production

Changes pushed to `main` trigger the GitHub Pages workflow and the automatic API deployment configured in [`render.yaml`](render.yaml). The Pages build serves the Angular application under `/adne/` and uses its generated `404.html` for direct navigation to application routes.

The [keep-alive workflow](.github/workflows/keep-alive.yml) calls the Render health endpoint at 14:00 UTC on days 1, 6, 11, 16, 21, 26, and 31 when present. The endpoint runs `SELECT 1` in PostgreSQL and returns HTTP 503 if the database is unavailable. The workflow also supports manual runs.
