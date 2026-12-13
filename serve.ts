// serve.ts — local play-test server for game/ (not part of the hand-in).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer(async (req, res) => {
  const path = (req.url || '/').split('?')[0];
  const file = join(process.cwd(), 'game', path === '/' ? 'index.html' : path);
  try { res.end(await readFile(file)); res.setHeader('content-type', types[extname(file)] || 'text/plain'); }
  catch { res.statusCode = 404; res.end('not found'); }
}).listen(8080, () => console.log('Bannerfall at http://localhost:8080'));
