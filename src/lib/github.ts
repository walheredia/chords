/**
 * Acceso mínimo a la API de contenidos de GitHub.
 * El token se guarda solo en este dispositivo (localStorage) y nunca se sube al repositorio.
 */
import { REPO, decodeBase64, encodeBase64 } from './syncLogic';

const TOKEN_KEY = 'vxv-github-token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
};

export const setToken = (token: string) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token.trim());
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // sin almacenamiento disponible
  }
};

export class GitHubError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  if (!token) throw new GitHubError('Falta el token de GitHub (Ajustes).', 0);
  const res = await fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (res.ok || res.status === 404) return res;
  const messages: Record<number, string> = {
    401: 'El token no es válido o venció.',
    403: 'El token no tiene permiso para escribir en el repositorio.',
    409: 'El archivo cambió en GitHub mientras se guardaba.',
    422: 'GitHub rechazó el cambio.',
  };
  throw new GitHubError(messages[res.status] ?? `Error de GitHub (${res.status}).`, res.status);
}

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

export interface RemoteFile {
  sha: string;
  text: string;
}

export async function getFile(path: string): Promise<RemoteFile | null> {
  const res = await api(`/contents/${encodePath(path)}?ref=${REPO.branch}`);
  if (res.status === 404) return null;
  const data = (await res.json()) as { sha: string; content: string };
  return { sha: data.sha, text: decodeBase64(data.content) };
}

export async function putFile(path: string, text: string, message: string, sha?: string): Promise<void> {
  const res = await api(`/contents/${encodePath(path)}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: encodeBase64(text), branch: REPO.branch, ...(sha ? { sha } : {}) }),
  });
  if (res.status === 404) throw new GitHubError('No se encontró el repositorio. ¿El token tiene acceso a "chords"?', 404);
}

export async function deleteFile(path: string, message: string, sha: string): Promise<void> {
  await api(`/contents/${encodePath(path)}`, {
    method: 'DELETE',
    body: JSON.stringify({ message, sha, branch: REPO.branch }),
  });
}

/** Comprueba que el token puede escribir en el repositorio. */
export async function testConnection(): Promise<string> {
  const res = await api('');
  if (res.status === 404) throw new GitHubError('El token no tiene acceso al repositorio "chords".', 404);
  const data = (await res.json()) as { full_name: string; permissions?: { push?: boolean } };
  if (data.permissions && !data.permissions.push) {
    throw new GitHubError('El token puede leer pero no escribir. Activá Contents: Read and write.', 403);
  }
  return data.full_name;
}
