import type { AppDatabase, Opportunity } from '../types/system.ts';

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchState(): Promise<AppDatabase> {
  const res = await fetch('/api/state');
  return handleJson<AppDatabase>(res);
}

export async function resetServerState(): Promise<AppDatabase> {
  const res = await fetch('/api/reset', { method: 'POST' });
  return handleJson<AppDatabase>(res);
}

export async function saveSettings(
  settings: Partial<AppDatabase['settings']>
): Promise<AppDatabase> {
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  return handleJson<AppDatabase>(res);
}

export async function createOpportunityApi(
  payload: Partial<Opportunity>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await fetch('/api/opportunities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updateOpportunityApi(
  id: string,
  patch: Partial<Opportunity>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await fetch(`/api/opportunities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function transferOpportunityApi(
  id: string,
  payload: { sentBy: string; fromDepartment: 'Reservations' | 'Sales'; notes: string }
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await fetch(`/api/opportunities/${encodeURIComponent(id)}/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function acceptTransferApi(
  id: string,
  acceptedBy: string
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await fetch(
    `/api/opportunities/${encodeURIComponent(id)}/accept-transfer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acceptedBy }),
    }
  );
  return handleJson(res);
}

export async function addFollowUpApi(
  id: string,
  payload: Record<string, unknown>
): Promise<{ opportunity: Opportunity; state: AppDatabase }> {
  const res = await fetch(`/api/opportunities/${encodeURIComponent(id)}/followups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function dismissAlertApi(alertId: string): Promise<AppDatabase> {
  const res = await fetch('/api/alerts/dismiss', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alertId }),
  });
  return handleJson<AppDatabase>(res);
}

export async function createPmFolioApi(
  payload: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await fetch('/api/pm-folios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updatePmFolioApi(
  id: string,
  patch: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await fetch(`/api/pm-folios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function deletePmFolioApi(id: string): Promise<AppDatabase> {
  const res = await fetch(`/api/pm-folios/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleJson<AppDatabase>(res);
}

export async function createCalendarTaskApi(
  payload: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await fetch('/api/calendar-tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updateCalendarTaskApi(
  id: string,
  patch: Record<string, unknown>
): Promise<{ state: AppDatabase }> {
  const res = await fetch(`/api/calendar-tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function deleteCalendarTaskApi(id: string): Promise<AppDatabase> {
  const res = await fetch(`/api/calendar-tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleJson<AppDatabase>(res);
}

export async function uploadReportPdfApi(
  endpoint: 'matrix' | 'journal' | 'cancelled',
  file: File,
  target: 'main' | 'honeymoon' = 'main',
  context?: {
    matrixReport?: AppDatabase['matrixReport'];
    journalReport?: AppDatabase['journalReport'];
    cancelledReport?: AppDatabase['cancelledReport'];
    honeymoonKeywords?: string[];
  }
): Promise<{
  report: unknown;
  comprehensiveReport?: AppDatabase['comprehensiveReport'];
  state: AppDatabase;
}> {
  const fd = new FormData();
  fd.append('file', file);
  if (context) {
    fd.append('context', JSON.stringify(context));
  }
  const url =
    endpoint === 'matrix'
      ? `/api/reports/matrix/upload?target=${target}`
      : `/api/reports/${endpoint}/upload`;
  const res = await fetch(url, { method: 'POST', body: fd });
  return handleJson(res);
}

export async function syncComprehensiveApi(): Promise<AppDatabase> {
  const res = await fetch('/api/reports/comprehensive/sync', { method: 'POST' });
  return handleJson<AppDatabase>(res);
}

export async function saveComprehensiveApi(
  payload: AppDatabase['comprehensiveReport']
): Promise<AppDatabase> {
  const res = await fetch('/api/reports/comprehensive', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<AppDatabase>(res);
}

export async function downloadExcelFile(
  url: string,
  filename: string,
  postBody?: unknown
): Promise<void> {
  const res = await fetch(
    url,
    postBody
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postBody),
        }
      : undefined
  );
  if (!res.ok) throw new Error('تعذر تصدير ملف Excel.');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}
