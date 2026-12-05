# Docker Container Deployment

Build and run Notepad (Frontend Web App + Backend Welcome/Health/Tiers API) in a container.

## Build Image
From the repository root:
```bash
docker build -f deployments/docker/Dockerfile -t notepad-app:1.0.4 .
```

## Run with Docker
```bash
docker run -d --name notepad-app -p 3000:3000 -v notepad_data:/data notepad-app:1.0.4
```

## Run with Docker Compose
```bash
docker compose -f deployments/docker/docker-compose.yml up -d --build
```

## Endpoints
- Frontend App & Welcome Page: `http://localhost:3000/`
- Backend Welcome Page: `http://localhost:3000/welcome`
- Health Probe: `http://localhost:3000/health`
- Prometheus Metrics: `http://localhost:3000/metrics`
- Pricing Tiers API: `http://localhost:3000/api/tiers`
