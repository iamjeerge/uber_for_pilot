type ApiResponse<T = unknown> = {
  data: T | null;
  error: string | null;
  meta?: Record<string, unknown>;
};

export function ok<T>(data: T, meta?: Record<string, unknown>, status = 200): Response {
  const body: ApiResponse<T> = { data, error: null, ...(meta ? { meta } : {}) };
  return Response.json(body, { status });
}

export function err(message: string, status = 400): Response {
  const body: ApiResponse = { data: null, error: message };
  return Response.json(body, { status });
}
