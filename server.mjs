import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);
const settingsPath = '/api/settings';
const firestoreUrl = new URL(
  'https://firestore.googleapis.com/v1/projects/rinta-ec7c5/databases/(default)/documents/publicSettings/enrollment'
);
for (const field of ['schoolYear', 'semester', 'enrollmentOpen', 'campus']) {
  firestoreUrl.searchParams.append('mask.fieldPaths', field);
}

const [index, script, stylesheet] = await Promise.all(
  ['index.html', 'app.js', 'styles.css'].map(file => readFile(new URL(file, import.meta.url), 'utf8'))
);
const page = index.replace('</head>', `<meta name="enrollment-settings-url" content="${settingsPath}">\n</head>`);
const assets = new Map([
  ['/', { body: page, type: 'text/html; charset=utf-8' }],
  ['/index.html', { body: page, type: 'text/html; charset=utf-8' }],
  ['/app.js', { body: script, type: 'text/javascript; charset=utf-8' }],
  ['/styles.css', { body: stylesheet, type: 'text/css; charset=utf-8' }]
]);

function send(response, status, type, body) {
  response.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(body);
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    send(response, 405, 'text/plain; charset=utf-8', 'Method not allowed');
    return;
  }

  const path = request.url.split('?')[0];
  if (path === settingsPath) {
    try {
      const upstream = await fetch(firestoreUrl, {
        signal: AbortSignal.timeout(4000)
      });
      if (!upstream.ok) throw new Error(`Firestore returned HTTP ${upstream.status}`);

      const body = JSON.stringify(await upstream.json());
      send(response, 200, 'application/json; charset=utf-8', body);
    } catch (error) {
      console.error('Enrollment settings request failed:', error.message);
      send(response, 502, 'application/json; charset=utf-8',
        JSON.stringify({ error: 'Enrollment settings are temporarily unavailable.' }));
    }
    return;
  }

  const asset = assets.get(path);
  if (asset) {
    send(response, 200, asset.type, asset.body);
    return;
  }
  send(response, 404, 'text/plain; charset=utf-8', 'Not found');
});

server.listen(port, host, () => {
  console.log(`Enrollment server listening at http://${host}:${server.address().port}`);
});
