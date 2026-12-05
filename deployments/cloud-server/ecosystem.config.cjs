module.exports = {
  apps: [
    {
      name: 'notepad-cloud-server',
      script: 'backend/server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        DEPLOYMENT_MODE: 'cloud-server',
        PORT: 3000,
        HOST: '0.0.0.0',
        NOTEPAD_TIER: 'pro'
      }
    }
  ]
};
