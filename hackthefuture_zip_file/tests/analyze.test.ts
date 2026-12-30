import { describe, expect, it, vi } from 'vitest';
import {
  createAnalyzeHandler,
  type ApiResponse,
} from '../api/analyze.ts';
import { MAX_INPUT_LENGTH } from '../src/shared/types.ts';

function createMockRes(): {
  res: ApiResponse;
  getStatus: () => number;
  getBody: () => unknown;
  getHeaders: () => Record<string, string>;
} {
  let statusCode = 0;
  let body: unknown;
  const headers: Record<string, string> = {};

  const res: ApiResponse = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
    },
    setHeader(name: string, value: string) {
      headers[name] = value;
    },
  };

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };
}

function geminiJsonResponse(text: string): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

const VALID_AI_JSON = JSON.stringify({
  projectTitle: 'Website',
  points: [
    {
      field: 'deliverables',
      status: 'confirmed',
      value: 'Contact form',
      quote: 'contact form',
      note: 'Stated clearly',
    },
    {
      field: 'budget',
      status: 'missing',
      value: null,
      quote: null,
      note: 'Not mentioned',
    },
  ],
  questions: [
    {
      field: 'timeline',
      text: 'What date should it go live?',
      priority: 1,
    },
  ],
});

const defaultEnv = (key: string): string | undefined => {
  if (key === 'LLM_API_KEY') return 'test-secret-key';
  if (key === 'LLM_MODEL') return 'gemini-3.5-flash-lite';
  return undefined;
};

describe('api/analyze handler', () => {
  it('rejects non-POST methods with 405 and Allow header', async () => {
    const handler = createAnalyzeHandler({ getEnv: defaultEnv });
    const mock = createMockRes();

    await handler({ method: 'GET' }, mock.res);

    expect(mock.getStatus()).toBe(405);
    expect(mock.getHeaders().Allow).toBe('POST');
    expect(mock.getBody()).toMatchObject({
      error: { code: 'INVALID_INPUT' },
    });
  });

  it('rejects empty or over-limit input with 400 INVALID_INPUT', async () => {
    const handler = createAnalyzeHandler({ getEnv: defaultEnv });

    const empty = createMockRes();
    await handler({ method: 'POST', body: { text: '   ' } }, empty.res);
    expect(empty.getStatus()).toBe(400);
    expect(empty.getBody()).toMatchObject({ error: { code: 'INVALID_INPUT' } });

    const over = createMockRes();
    await handler(
      { method: 'POST', body: { text: 'a'.repeat(MAX_INPUT_LENGTH + 1) } },
      over.res,
    );
    expect(over.getStatus()).toBe(400);
    expect(over.getBody()).toMatchObject({ error: { code: 'INVALID_INPUT' } });
  });

  it('returns 503 AI_UNAVAILABLE when LLM_API_KEY is missing', async () => {
    const handler = createAnalyzeHandler({ getEnv: () => undefined });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: 'Need a website' } }, mock.res);

    expect(mock.getStatus()).toBe(503);
    expect(mock.getBody()).toMatchObject({
      error: { code: 'AI_UNAVAILABLE' },
    });
  });

  it('returns validated JSON, sends API key in header, strips extra AI fields, and does not log message text', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const secretText = 'Need a modern website with a contact form, [EMAIL_1]';
    const withExtraFields = JSON.stringify({
      ...JSON.parse(VALID_AI_JSON),
      score: 99,
      points: [
        {
          field: 'deliverables',
          status: 'confirmed',
          value: 'Contact form',
          quote: 'contact form',
          note: 'Stated clearly',
          verified: true,
          span: [0, 10],
        },
      ],
    });

    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      geminiJsonResponse(withExtraFields),
    );
    const handler = createAnalyzeHandler({ fetchFn, getEnv: defaultEnv });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: secretText } }, mock.res);

    expect(mock.getStatus()).toBe(200);
    const body = mock.getBody() as Record<string, unknown>;
    expect(body.score).toBeUndefined();
    const firstPoint = (body.points as Array<Record<string, unknown>>)[0];
    expect(firstPoint?.verified).toBeUndefined();
    expect(firstPoint?.span).toBeUndefined();

    const [url, init] = fetchFn.mock.calls[0]!;
    expect(String(url)).not.toContain('test-secret-key');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-secret-key',
    );
    expect(String(init?.body)).toContain('<client_message>');
    expect(logSpy).not.toHaveBeenCalled();

    logSpy.mockRestore();
  });

  it('retries once when first model output fails Zod validation, then succeeds', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(geminiJsonResponse('{"projectTitle": "Website", "points": "bad"}'))
      .mockResolvedValueOnce(geminiJsonResponse(VALID_AI_JSON));

    const handler = createAnalyzeHandler({ fetchFn, getEnv: defaultEnv });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: 'Need a contact form' } }, mock.res);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(mock.getStatus()).toBe(200);
  });

  it('returns 502 AI_INVALID_OUTPUT when both attempts return invalid output', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(geminiJsonResponse('not json at all'));

    const handler = createAnalyzeHandler({ fetchFn, getEnv: defaultEnv });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: 'Need a website' } }, mock.res);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(mock.getStatus()).toBe(502);
    expect(mock.getBody()).toMatchObject({
      error: { code: 'AI_INVALID_OUTPUT' },
    });
  });

  it('returns 504 AI_TIMEOUT when the upstream call times out', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Timed out', 'AbortError'));
          });
        }),
    );

    const handler = createAnalyzeHandler({
      fetchFn,
      getEnv: defaultEnv,
      timeoutMs: 25,
    });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: 'Need a website' } }, mock.res);

    expect(mock.getStatus()).toBe(504);
    expect(mock.getBody()).toMatchObject({
      error: { code: 'AI_TIMEOUT' },
    });
  });

  it('returns 503 AI_UNAVAILABLE on upstream HTTP error', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('Service unavailable', { status: 500 }),
    );
    const handler = createAnalyzeHandler({ fetchFn, getEnv: defaultEnv });
    const mock = createMockRes();

    await handler({ method: 'POST', body: { text: 'Need a website' } }, mock.res);

    expect(mock.getStatus()).toBe(503);
    expect(mock.getBody()).toMatchObject({
      error: { code: 'AI_UNAVAILABLE' },
    });
  });
});
