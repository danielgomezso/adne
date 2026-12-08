# ADNE · Administrador de Notas de Estudiantes

ADNE es una aplicación web para organizar ciclos lectivos, carreras, planes de estudio, cursos y evaluaciones. Permite seguir el avance de cada curso, estimar la nota necesaria para aprobar y descargar un reporte semestral en PDF. Los ciclos cerrados conservan sus cursos y evaluaciones en un historial de solo lectura.

| Recurso | Enlace |
| --- | --- |
| Aplicación web | [ADNE en GitHub Pages](https://danielgomezso.github.io/adne/) |
| Documentación interactiva de la API | [Swagger UI en Render](https://adne-api-t7l1.onrender.com/swagger-ui.html) |
| Estado de la API | [Endpoint de salud en Render](https://adne-api-t7l1.onrender.com/api/health) |

## Cuenta Demo

En la pantalla de inicio de sesión, selecciona **Probar Cuenta Demo** o ingresa estas credenciales públicas.

| Campo | Valor |
| --- | --- |
| Carné | `DEMO-001` |
| Contraseña | `AdneDemo2026!` |

Cada acceso Demo crea una copia temporal de los datos de ejemplo para que puedas practicar con tus propios cambios durante la sesión.

## Funcionalidades

- El **Dashboard** muestra un calendario mensual con evaluaciones, las fechas del ciclo lectivo y el flujo para descargar el reporte y archivar el ciclo.
- **Carreras y Plan de Estudios** permite administrar varias carreras, guardar notas y vincular un plan externo. Los cursos se agrupan por ciclo activo o archivado.
- **Cursos y Calificaciones** permite definir rubros y sus porcentajes, registrar evaluaciones en puntos, porcentaje o nota base 100 y consultar el avance ponderado del curso.
- El **reporte semestral** se genera con jsPDF en el navegador e incluye cursos, rubros, evaluaciones, fechas y puntos obtenidos y posibles.

En un rubro de cantidad fija, cada evaluación recibe el peso del rubro dividido entre la cantidad prevista. Con **Por definir**, el peso se reparte entre todas las evaluaciones registradas, incluidas las que esperan calificación. Agregar o eliminar evaluaciones en ese modo recalcula la ponderación. La nota acumulada es la suma de los resultados ponderados y el porcentaje evaluado suma el peso de las evaluaciones ya calificadas.

## Stack y arquitectura

| Capa | Tecnología |
| --- | --- |
| Frontend | Angular 22, TypeScript, RxJS, Tailwind CSS, jsPDF y Vitest |
| Backend | Java 21, Spring Boot, Spring Security con JWT, Spring Data JPA, JDBC y OpenAPI |
| Base de datos | PostgreSQL en Supabase, con migraciones Flyway |
| Despliegue | GitHub Actions y GitHub Pages para el frontend, Docker y Render para la API |

```mermaid
flowchart LR
    Student["Estudiante"] --> Web["Angular · GitHub Pages"]
    Web -->|"HTTPS · JSON · JWT"| Api["Spring Boot · Render"]
    Api -->|"JDBC · TLS"| Database[("PostgreSQL · Supabase")]
    Api -->|"Migraciones versionadas"| Flyway["Flyway"]
    Flyway --> Database
    Web -->|"Exportación local"| Report["Reporte PDF · jsPDF"]
```

## Directorios del repositorio

| Directorio | Contenido |
| --- | --- |
| [`adne-frontend/`](adne-frontend/) | Aplicación web, identidad visual y pruebas de interfaz |
| [`adne-backend/`](adne-backend/) | API REST, autenticación, reglas académicas y migraciones Flyway |
| [`database/`](database/) | [Esquema SQL](database/01_schema.sql), [datos de la Cuenta Demo](database/02_seed_demo.sql) y [diagrama entidad-relación](database/erd.md) con [versión SVG](database/erd.svg) |
| [`docs/`](docs/) | Carpeta reservada para el PDF técnico del proyecto. El PDF está pendiente de incorporarse al repositorio. |
| [`video/`](video/) | Carpeta reservada para la demostración visual del proyecto. El video está pendiente de incorporarse al repositorio. |

## Ejecutar en local

Necesitas Git, JDK 21, Node.js 26 con npm y PostgreSQL. Los pasos siguientes usan Docker para iniciar PostgreSQL. Maven se ejecuta mediante el wrapper del repositorio.

1. Clona el repositorio e inicia la base de datos.

   ```sh
   git clone https://github.com/danielgomezso/adne.git
   cd adne
   docker run --name adne-postgres -e POSTGRES_DB=adne -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=adne-local -p 127.0.0.1:5432:5432 -d postgres:16
   ```

2. Copia [`.env.example`](.env.example) como `.env` en la raíz. En Bash usa `cp .env.example .env` y en PowerShell usa `Copy-Item .env.example .env`. Configura `DB_PASSWORD=adne-local` y asigna a `JWT_SECRET` un valor aleatorio privado de al menos 32 bytes. Puedes generarlo con `openssl rand -hex 32`. Si usas otra instancia de PostgreSQL, ajusta también `DB_URL` y `DB_USER`.

3. Desde la raíz, ejecuta el backend.

   ```sh
   cd adne-backend
   ./mvnw spring-boot:run
   ```

   En PowerShell usa `.\mvnw.cmd spring-boot:run` dentro de `adne-backend`. Al arrancar, Flyway crea el esquema e instala los datos Demo. La API queda en [localhost:8080](http://localhost:8080/swagger-ui.html).

4. En otra terminal abierta en la raíz, instala y ejecuta el frontend.

   ```sh
   cd adne-frontend
   npm ci
   npm start
   ```

   Abre [localhost:4200](http://localhost:4200). Para verificar el frontend, ejecuta `npm test` y `npm run build` dentro de `adne-frontend`. Para probar el backend, ejecuta `./mvnw test` desde `adne-backend` o `.\mvnw.cmd test` en PowerShell.

Los cambios publicados en `main` activan el flujo de GitHub Pages y el despliegue automático de la API configurado en [`render.yaml`](render.yaml).
