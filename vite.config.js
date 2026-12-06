import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApiRequest } from './server/httpHandler.js';

function floodlensApiDevPlugin() {
  return {
    name: 'floodlens-api-dev-middleware',
    configureServer(server) {
      const envPath = path.resolve(process.cwd(), '.env');
      if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(envPath);
      }

      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith('/api/')) {
          const handled = await handleApiRequest(req, res);
          if (handled) return;
        }
        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), floodlensApiDevPlugin()],
  server: {
    port: 5173
  }
});
