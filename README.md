# aws_compras (`compras.eduba.lat`)

[![Architecture diagram of includeovalle/aws_compras](https://gitdiagram.com/includeovalle/aws_compras/diagram.png)](https://gitdiagram.com/includeovalle/aws_compras?utm_source=readme&utm_medium=picture)

Full-stack web application built with Node.js, TypeScript, PostgreSQL, and Drizzle ORM, deployed on AWS EC2 with Docker, monitored via Google Cloud Logging through the Google Cloud Ops Agent, and automated with a GitHub Actions CI/CD pipeline.

## Architecture & How It Works

- **Backend & Core Logic:** Node.js (`>=26.0.0`, tested on v26) with TypeScript (`tsconfig.json` and `tsconfig.build.json`), compiling output to `dist/`.
- **Database & ORM:** PostgreSQL managed with **Drizzle ORM** and **Drizzle Kit** (`drizzle.config.ts` and `db/writer.drizzle.ts`).
- **Frontend & Utilities:** Application modules and assets organized under `frontend/`, `lib/`, `middleware/`, `src/`, `scripts/`, `utils.ts`, `index.ts`, and `config.ts`.
- **Containerization & Deployment:** Packaged with `Dockerfile` and `compose.yml` on an AWS EC2 instance, served behind Nginx at `https://compras.eduba.lat/`.
- **Google Cloud Observability:** The **Google Cloud Ops Agent** (GCP project `compras` / `compras-436420`) collects logs from Nginx and the `compras` Docker container via `/etc/google-cloud-ops-agent/config.yaml`. Because the container hash changes every time the container is recreated, `/usr/local/bin/update-ops-agent-compras.sh` resolves the active `LogPath` via `docker inspect`, updates `config.yaml` (after backing it up to `config.yaml.bak`), and restarts `google-cloud-ops-agent`.
- **CI/CD (GitHub Actions):** Configured in `.github/workflows/deploy.yml` on pushes to `main`:
  1. **`test` job:** Sets up Node.js, generates `.env` with `DATABASE_WRITE_URL`, installs dependencies via `npm ci`, compiles `dist/` with `npm run build`, and runs `npm run test:all` (executing tests against an ephemeral database).
  2. **`deploy` job:** Runs only if `test` succeeds (`needs: test`), connects via SSH to the EC2 instance, updates the application container, and executes `/usr/local/bin/update-ops-agent-compras.sh` via a `NOPASSWD` rule in `/etc/sudoers.d/ops-agent-compras`.

## Project Structure

```text
├── src/                  # Application modules and test suites (*.test.ts)
├── db/                   # Drizzle schemas and database configuration (writer.drizzle.ts)
├── lib/                  # Shared libraries and helpers
├── middleware/           # Application middlewares
├── frontend/             # Frontend assets and UI files
├── scripts/              # Development, server, and database helper scripts
├── dist/                 # Compiled TypeScript output (git-ignored)
├── Dockerfile            # Container image definition
├── compose.yml           # Docker Compose service orchestration
├── drizzle.config.ts     # Drizzle Kit configuration
├── tsconfig.json         # Base TypeScript configuration
├── tsconfig.build.json   # Build-specific TypeScript configuration (outputs to dist/)
└── package.json          # Dependencies and npm scripts
```

### Real-Time Observability (Google Cloud Logging)

![Nginx and Docker container logs in Google Cloud Logging](./frontend/public/assets/logs_screenshot.png)

---

## Esp

---

Aplicación full-stack construida con Node.js, TypeScript, PostgreSQL y Drizzle ORM, desplegada en AWS EC2 con Docker y conectada a Google Cloud Logging mediante Google Cloud Ops Agent, con pipeline de CI/CD en GitHub Actions.

## Arquitectura y funcionamiento

- **Backend y lógica de negocio:** Node.js (`>=26.0.0`, probado en v26) con TypeScript (`tsconfig.json` y `tsconfig.build.json`), compilando la salida a `dist/`.
- **Base de datos y ORM:** PostgreSQL gestionado con **Drizzle ORM** y **Drizzle Kit** (`drizzle.config.ts` y `db/writer.drizzle.ts`).
- **Frontend y utilidades:** Archivos en `frontend/`, `lib/`, `middleware/`, `src/`, `scripts/`, `utils.ts`, `index.ts` y `config.ts`.
- **Contenedorización y despliegue:** Empaquetado con `Dockerfile` y `compose.yml` en una instancia AWS EC2, servido detrás de Nginx en `https://compras.eduba.lat/`.
- **Observabilidad en Google Cloud:** El **Google Cloud Ops Agent** (proyecto GCP `compras` / `compras-436420`) recolecta logs de Nginx y del contenedor `compras` desde `/etc/google-cloud-ops-agent/config.yaml`. Como el hash del contenedor cambia en cada recreación, el script `/usr/local/bin/update-ops-agent-compras.sh` obtiene el `LogPath` actual con `docker inspect`, actualiza `config.yaml` (respaldando antes en `config.yaml.bak`) y reinicia `google-cloud-ops-agent`.
- **CI/CD (GitHub Actions):** Definido en `.github/workflows/deploy.yml` sobre la rama `main`:
  1. **Job `test`:** Configura Node.js, genera el `.env` con `DATABASE_WRITE_URL`, instala dependencias con `npm ci`, compila `dist/` con `npm run build` y ejecuta `npm run test:all` (incluyendo pruebas con base de datos efímera).
  2. **Job `deploy`:** Se ejecuta únicamente si `test` pasa (`needs: test`), conecta por SSH a la EC2, actualiza el código/contenedor y ejecuta `/usr/local/bin/update-ops-agent-compras.sh` mediante regla `NOPASSWD` en `/etc/sudoers.d/ops-agent-compras`.

### Observabilidad en tiempo real (Google Cloud Logging)

![Logs de Nginx y contenedor Docker en Google Cloud Logging](./frontend/public/assets/logs_screenshot.png)

## Estructura del proyecto

```text
├── src/                  # Módulos de aplicación y pruebas (*.test.ts)
├── db/                   # Esquemas y configuración de Drizzle (writer.drizzle.ts)
├── lib/                  # Utilidades y librerías compartidas
├── middleware/           # Middlewares de la aplicación
├── frontend/             # Recursos de interfaz
├── scripts/              # Scripts de desarrollo, servidor y base de datos
├── dist/                 # Salida compilada de TypeScript (ignorada en Git)
├── Dockerfile            # Definición de imagen de contenedor
├── compose.yml           # Orquestación de servicios con Docker Compose
├── drizzle.config.ts     # Configuración de Drizzle Kit
├── tsconfig.json         # Configuración base de TypeScript
├── tsconfig.build.json   # Configuración para compilación a dist/
└── package.json          # Dependencias y scripts npm
```
