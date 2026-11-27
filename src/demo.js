import { createTwoFilesPatch } from 'diff';
const examples = [
  ['src/lib/api.ts', `import { getSession } from './auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function fetcher<T>(path: string): Promise<T> {
  const session = await getSession();
  const response = await fetch(API_URL + path, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: \`Bearer \${session?.token}\`,
    },
  });

  if (!response.ok) {
    throw new Error('Something went wrong');
  }

  return response.json();
}
`, `import { getSession } from './auth';
import { ApiError } from './errors';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface FetchOptions extends RequestInit {
  timeout?: number;
}

export async function fetcher<T>(
  path: string,
  { timeout = 10_000, ...options }: FetchOptions = {},
): Promise<T> {
  const session = await getSession();
  const response = await fetch(API_URL + path, {
    ...options,
    signal: AbortSignal.timeout(timeout),
    headers: {
      'Content-Type': 'application/json',
      ...(session?.token && { Authorization: \`Bearer \${session.token}\` }),
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status, await response.text());
  }

  return response.json();
}
`],
  ['src/lib/errors.ts', '', `export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}
`],
  ['src/components/project-list.tsx', `import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../lib/api';

export function ProjectList() {
  const { data } = useQuery({
    queryKey: ['projects'],
    queryFn: () => fetcher('/projects'),
  });

  return <ul>{data?.map(project => <li>{project.name}</li>)}</ul>;
}
`, `import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../lib/api';
import { EmptyState } from './empty-state';

export function ProjectList() {
  const { data, isPending, error } = useQuery({
    queryKey: ['projects'],
    queryFn: () => fetcher('/projects'),
    retry: 2,
  });

  if (isPending) return <p>Loading projects…</p>;
  if (error) return <p role="alert">Unable to load projects.</p>;
  if (!data?.length) return <EmptyState />;

  return <ul>{data.map(project => <li key={project.id}>{project.name}</li>)}</ul>;
}
`],
  ['src/components/empty-state.tsx', '', `export function EmptyState() {
  return (
    <section aria-label="No projects">
      <h2>Your next project starts here</h2>
      <p>Create a project to bring your ideas together.</p>
      <a href="/projects/new">Create project</a>
    </section>
  );
}
`],
  ['tests/api.test.ts', '', `import { describe, it, expect } from 'vitest';
import { ApiError } from '../src/lib/errors';

describe('ApiError', () => {
  it('identifies unauthorized responses', () => {
    const error = new ApiError(401, 'Session expired');
    expect(error.isUnauthorized).toBe(true);
    expect(error.message).toBe('Session expired');
  });

  it('preserves server error status', () => {
    const error = new ApiError(500, 'Unavailable');
    expect(error.status).toBe(500);
    expect(error.isUnauthorized).toBe(false);
  });
});
`],
  ['README.md', '# Workspace\n\nA place for your projects.\n\n## Development\n\nRun `npm run dev` to get started.\n', '# Workspace\n\nA place for your projects.\n\n## Development\n\nRun `npm run dev` to get started.\n\n## API client\n\nRequests time out after 10 seconds. Override the `timeout` option\nfor long-running operations. HTTP failures throw an `ApiError`\nwith the original status code and response body.\n'],
];
export const demo = { name: 'workspace', repo: 'example/workspace', branch: 'feat/improve-api-client', branches: ['main', 'develop'], base: 'main', mode: 'branch', snapshot: 'demo-v1', demo: true, skipped: [], patch: examples.map(([name, before, after]) => `diff --git a/${name} b/${name}\n` + createTwoFilesPatch(before ? `a/${name}` : '/dev/null', `b/${name}`, before, after)).join('') };
