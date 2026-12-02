import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config: the React plugin adds JSX transform and Fast Refresh in dev.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
