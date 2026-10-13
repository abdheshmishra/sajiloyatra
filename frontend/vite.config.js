import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite = the development server and build tool for the React app.
// The proxy forwards every request starting with /api to the ASP.NET Core API,
// so the browser sees one origin (no CORS issues while developing).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5090',
    },
  },
});
