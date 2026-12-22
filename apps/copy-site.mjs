// Copies the website's own files into an app: node ../copy-site.mjs <folder>
import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), to = resolve(process.argv[2]);
if (!to.startsWith(join(root, 'apps'))) throw new Error('The folder must be inside apps/');
await rm(to, { recursive: true, force: true }); await mkdir(to, { recursive: true });
for (const f of ['index.html', 'privacy.html', 'style.css', 'manifest.json', 'icon.png', 'logo.svg', 'js', 'data', 'vendor', 'voice']) await cp(join(root, f), join(to, f), { recursive: true });
