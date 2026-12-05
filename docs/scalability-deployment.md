# Scalability and Deployment

Notepad supports both desktop-first offline execution and multi-target web, container, cloud, serverless, native Win32, and Android deployments.

## 1. Welcome Pages & Health Telemetry
- **Frontend Welcome Page**: `frontend/src/components/WelcomePage.jsx` provides quick-start templates, recent workspace files, active pricing tier badge, and health status shortcut.
- **Backend Welcome Page**: `backend/server.js` (`GET /welcome`, `GET /backend`, or `GET /` in backend-only mode) renders an HTML gateway overview with live health probes and endpoints.
- **Application Health Metrics & Dashboard**:
  - Electron IPC (`get-health-metrics`, `run-health-check`) and HTTP endpoints (`/health`, `/ready`, `/metrics`, `/api/health`).
  - Interactive UI dashboard in **Settings -> Health** (`HealthDashboardTab.jsx`) with heap/RSS memory, CPU/RAM load, SQLite query latency, table row counts, and subsystem health checks.

## 2. Pricing Tiers
Configured centrally in `tiers.config.json`:
- **Freemium** (\$0/mo)
- **Basic** (\$4/mo)
- **Pro** (\$12/mo)
- **Max** (\$29/mo)

Exposed in **Settings -> Plans** (`PricingTiersTab.jsx`) and `/api/tiers`.

## 3. Optional Deployment Targets
1. **Docker Container**: `deployments/docker/Dockerfile` & `deployments/docker/docker-compose.yml`
2. **Kubernetes Pod & Cluster**: `deployments/kubernetes/pod.yaml`, `deployment.yaml`, `service.yaml`, `configmap.yaml`, `ingress.yaml`, `kustomization.yaml`
3. **Cloud Server (VM / PaaS)**: `deployments/cloud-server/ecosystem.config.cjs`, `notepad.service`, `nginx.conf`, `deploy.sh`, `Procfile`
4. **Serverless (AWS Lambda / Vercel / Netlify)**: `deployments/serverless/handler.js`, `serverless.yml`, `vercel.json`, `netlify.toml`
5. **Native Desktop App Executables (Two Separate Targets)**:
   - **Existing Electron App**: `frontend/package.json` (`npm run package`) & `builder/` (`deployments/desktop-electron/`)
   - **Native Win32 C++ Executable**: `deployments/desktop-win32/` (`NotepadWin32.exe` via CMake / MSVC / MinGW)
6. **Native Android App Executable (Kotlin)**: `deployments/android-kotlin/` (Gradle Kotlin Android project producing `.apk` / `.aab`)
