# Cloud Server Deployment (VM / PaaS)

Deploy Notepad to any Linux Cloud VM (AWS EC2, GCP Compute Engine, Azure VM, DigitalOcean) or PaaS (Render, Railway, Fly.io, Heroku).

## Quick Deploy Script
```bash
chmod +x deployments/cloud-server/deploy.sh
./deployments/cloud-server/deploy.sh
```

## PM2 Process Manager
```bash
cd frontend && npm ci && npm run build && cd ..
pm2 start deployments/cloud-server/ecosystem.config.cjs
```

## Systemd + Nginx (Linux VM)
1. Copy repository to `/opt/notepad` and build frontend (`cd /opt/notepad/frontend && npm ci && npm run build`).
2. Install service:
   ```bash
   sudo mkdir -p /var/lib/notepad && sudo chown www-data:www-data /var/lib/notepad
   sudo cp deployments/cloud-server/notepad.service /etc/systemd/system/
   sudo systemctl enable --now notepad
   ```
3. Configure Nginx:
   ```bash
   sudo cp deployments/cloud-server/nginx.conf /etc/nginx/sites-available/notepad
   sudo ln -s /etc/nginx/sites-available/notepad /etc/nginx/sites-enabled/notepad
   sudo nginx -t && sudo systemctl reload nginx
   ```
