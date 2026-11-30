/**
 * Downloads a PDF from an authenticated backend route using the in-memory Bearer token
 * (never leaking tokens in URLs) and triggers a clean browser file download.
 */
export async function downloadAuthorizedPdf(
  authFetch: (input: string, init?: RequestInit) => Promise<Response>,
  url: string,
  fallbackFilename: string
): Promise<void> {
  const res = await authFetch(url, { method: 'GET' });
  if (!res.ok) {
    let message = 'Could not download PDF document.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Ignore non-JSON error
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}
