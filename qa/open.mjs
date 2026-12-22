#!/usr/bin/env node
// 장면 바로 열기: 흐름도와 목록에서 골라 원하는 화면을 바로 띄운다.
//   npm run qa:open      → http://localhost:5199/qa/
// 플레이하던 기록과 섞이지 않도록 전용 포트를 쓰고, 클라우드로 나가는 연결을 막는다.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  cacheDir: join(root, 'node_modules', '.vite-qa'),
  server: {
    port: 5199, strictPort: true, open: process.argv.includes('--no-open') ? false : '/qa/',
    headers: { 'Content-Security-Policy': "connect-src 'self' ws://localhost:5199" },
  },
});
await server.listen();
console.log('장면 바로 열기: http://localhost:5199/qa/');
