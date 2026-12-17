import { readFileSync, existsSync } from 'node:fs';
const file = new URL('../cdk-outputs.json', import.meta.url);
if (existsSync(file)) {
  const app = JSON.parse(readFileSync(file, 'utf8')).SahayogApp;
  process.env.VITE_API_URL ??= app.ApiUrl.replace(/\/+$/, '');
  process.env.VITE_USER_POOL_ID ??= app.UserPoolId;
  process.env.VITE_CLIENT_ID ??= app.ClientId;
}
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: { sourcemap: false, chunkSizeWarningLimit: 900 },
});
