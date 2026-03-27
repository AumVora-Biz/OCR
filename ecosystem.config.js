/**
 * PM2 Configuration — run both scanner cron and dashboard
 *
 * Install: npm install -g pm2
 * Start:   pm2 start ecosystem.config.js
 * Logs:    pm2 logs
 * Status:  pm2 status
 * Stop:    pm2 stop all
 */
module.exports = {
  apps: [
    {
      name: "sentinel-dashboard",
      script: "src/dashboard.js",
      instances: 1,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      env: {
        NODE_ENV: "production",
        DASHBOARD_PORT: 3000,
      },
    },
    {
      name: "sentinel-scanner",
      script: "src/scanner.js",
      instances: 1,
      autorestart: true,
      max_restarts: 5,
      restart_delay: 10000,
      cron_restart: "0 5 * * *", // Restart daily at 5 AM to clear memory
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
