// Plain HTTP: reads requests, finds the handler, sends JSON, downloads and the files of the web app.
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { Invalid } from './validate.ts';

const MAX_BODY = 1_000_000;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

export class HttpError extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}
export const found = (ok: unknown, code: string) => {
  if (!ok) throw new HttpError(404, code);
};

/** Not JSON for the page but a file to download. */
export class Download {
  name: string;
  type: string;
  content: string;
  constructor(name: string, type: string, content: string) {
    this.name = name;
    this.type = type;
    this.content = content;
  }
}

export interface Call {
  /** What stands in the place of :id. */
  id: string;
  query: URLSearchParams;
  /** `max` in bytes, if more than usual is to be expected. */
  body: (max?: number) => Promise<unknown>;
  token: string;
}
export type Routes = Record<string, (call: Call) => unknown>;

async function readBody(req: IncomingMessage, max = MAX_BODY): Promise<unknown> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'json_expected');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > max) throw new HttpError(413, 'too_large');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
}

/** Finds the handler. Fixed paths win over those with :id. */
export function router(routes: Routes) {
  const open = Object.entries(routes)
    .filter(([route]) => route.includes(':id'))
    .map(([route, run]) => ({ pattern: new RegExp(`^${route.replace(':id', '([a-z0-9-]+)')}$`), run }));
  return (route: string) => {
    if (Object.hasOwn(routes, route)) return { run: routes[route], id: '' };
    for (const { pattern, run } of open) {
      const match = pattern.exec(route);
      if (match) return { run, id: match[1] };
    }
    throw new HttpError(404, 'not_found');
  };
}

function statusOf(e: unknown): number {
  if (e instanceof HttpError) return e.status;
  if (e instanceof Invalid) return 422;
  return e instanceof URIError ? 400 : 500;
}

/** `dist` is the folder with the built web app, `healthy` throws if the server cannot do its job. */
export function serve(route: ReturnType<typeof router>, dist: string, healthy: () => void): Server {
  async function api(req: IncomingMessage, res: ServerResponse, path: string, query: URLSearchParams) {
    const { run, id } = route(`${req.method} ${path}`);
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
    const answer = await run({ id, query, token, body: (max) => readBody(req, max) });
    if (answer instanceof Download) {
      res.writeHead(200, { 'content-type': answer.type, 'content-disposition': `attachment; filename="${answer.name}"` });
      return res.end(answer.content);
    }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(answer ?? {}));
  }

  async function file(res: ServerResponse, path: string) {
    const name = normalize(path === '/' ? '/index.html' : path);
    const data = await readFile(join(dist, name)).catch(() => {
      throw new HttpError(404, 'not_found');
    });
    // Files in assets/ have a new name whenever they change.
    const cache = name.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream', 'cache-control': cache });
    res.end(data);
  }

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://x');
      const path = decodeURIComponent(url.pathname);
      if (path === '/healthz') {
        healthy();
        res.end('ok\n');
      } else if (path.startsWith('/api/')) await api(req, res, path, url.searchParams);
      else await file(res, path);
    } catch (e) {
      const status = statusOf(e);
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: status === 500 ? 'internal' : (e as Error).message }));
    }
  });
}
