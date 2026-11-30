/**
 * Safely parses JSON from a fetch Response without ever throwing
 * "Unexpected token '<', <!doctype ... is not valid JSON" when an HTML page
 * or proxy error is returned.
 */
export async function readJsonSafe<T extends object>(
  res: Response,
  fallbackError = 'Could not reach CropConnect right now. Please try again.'
): Promise<{ ok: boolean; status: number; data: Partial<T>; error: string | null }> {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    return {
      ok: res.ok,
      status: res.status,
      data: {},
      error: res.ok ? null : fallbackError,
    };
  }

  // Guard against HTML responses (e.g. <!doctype html> from proxy/gateway errors)
  if (trimmed.startsWith('<')) {
    return {
      ok: false,
      status: res.status,
      data: {},
      error: fallbackError,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as Partial<T> & { error?: string };
    const errorMsg =
      !res.ok
        ? typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error
          : fallbackError
        : null;
    return {
      ok: res.ok,
      status: res.status,
      data: parsed,
      error: errorMsg,
    };
  } catch {
    return {
      ok: false,
      status: res.status,
      data: {},
      error: fallbackError,
    };
  }
}
