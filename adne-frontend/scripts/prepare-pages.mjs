import { copyFile, mkdir } from 'node:fs/promises';

const output = new URL('../dist/adne-frontend/browser/', import.meta.url);
await copyFile(new URL('index.html', output), new URL('404.html', output));
for (const route of ['login', 'register', 'profile', 'dashboard', 'careers', 'courses', 'schedule']) {
  const directory = new URL(route + '/', output);
  await mkdir(directory, { recursive: true });
  await copyFile(new URL('index.html', output), new URL('index.html', directory));
}
