/**
 * Colyseus Cloud Deployment Configuration.
 * See documentation: https://docs.colyseus.io/deployment/cloud
 */

module.exports = {
  apps: [{
    name: "colyseus-app",
    script: "dist/server/server.mjs",
    time: true,
    watch: false,
    // Keep one authoritative process until a shared presence/driver is configured.
    instances: 1,
    exec_mode: "fork",
    wait_ready: true,
    max_memory_restart: "512M",
  }],
};
