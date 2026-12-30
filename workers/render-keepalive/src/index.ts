interface Env {
  API_ORIGIN: string;
  KEEPALIVE_TIMEOUT_MS?: string;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface KeepaliveResult {
  ok: boolean;
  url: string;
  status: number | null;
  durationMs: number;
  error?: string;
}

const DEFAULT_TIMEOUT_MS = 10000;
const HEALTH_PATH = '/health/live';

export default {
  async scheduled(
    _controller: unknown,
    env: Env,
    ctx: WorkerExecutionContext
  ): Promise<void> {
    ctx.waitUntil(runKeepalive(env));
  },

  async fetch(
    request: Request,
    env: Env
  ): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/run') {
      const result = await runKeepalive(env);
      return json(result, result.ok ? 200 : 502);
    }

    if (request.method === 'GET' && url.pathname === '/') {
      return json(
        {
          ok: true,
          service: 'camille-render-keepalive',
          schedule: '*/10 * * * *',
          target: `${(env.API_ORIGIN ?? '').trim().replace(/\/+$/, '')}${HEALTH_PATH}`,
        },
        200
      );
    }

    return json(
      {
        ok: false,
        error: 'Not found',
      },
      404
    );
  },
};

async function runKeepalive(env: Env): Promise<KeepaliveResult> {
  const startedAt = Date.now();
  const origin = (env.API_ORIGIN ?? '').trim().replace(/\/+$/, '');

  if (!origin) {
    const result: KeepaliveResult = {
      ok: false,
      url: HEALTH_PATH,
      status: null,
      durationMs: 0,
      error: 'Missing API_ORIGIN',
    };
    console.error(`render-keepalive failed: ${result.error}`);
    return result;
  }

  const targetUrl = `${origin}${HEALTH_PATH}`;
  const timeoutMs = parseTimeoutMs(env.KEEPALIVE_TIMEOUT_MS);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'cache-control': 'no-cache',
        'user-agent': 'camille-render-keepalive/1.0',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const result: KeepaliveResult = {
        ok: false,
        url: targetUrl,
        status: response.status,
        durationMs: Date.now() - startedAt,
        error: `health endpoint returned ${response.status}`,
      };
      console.error(`render-keepalive failed: ${result.error} (${targetUrl})`);
      return result;
    }

    return {
      ok: true,
      url: targetUrl,
      status: response.status,
      durationMs: Date.now() - startedAt,
    };
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const result: KeepaliveResult = {
      ok: false,
      url: targetUrl,
      status: null,
      durationMs: Date.now() - startedAt,
      error: message,
    };
    console.error(`render-keepalive failed: ${message} (${targetUrl})`);
    return result;
  }
  finally {
    clearTimeout(timeoutId);
  }
}

function parseTimeoutMs(value?: string): number {
  const parsedValue = Number(value ?? String(DEFAULT_TIMEOUT_MS));

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return DEFAULT_TIMEOUT_MS;
  }

  return parsedValue;
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
    },
  });
}
