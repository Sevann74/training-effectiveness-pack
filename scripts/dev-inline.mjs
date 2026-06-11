import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const server = await createServer({
  configFile: false,
  root: process.cwd(),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});

await server.listen();
server.printUrls();

await new Promise(() => {});
