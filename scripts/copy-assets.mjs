import { copyFile, mkdir } from 'node:fs/promises';

const destination = new URL('../dist/', import.meta.url);
await mkdir(destination, { recursive: true });
await copyFile(new URL('../src/tokens.css', import.meta.url), new URL('tokens.css', destination));
