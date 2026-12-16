import {expect, test} from 'vitest';
import {dockerFixture} from './test-support';

test('aborts without a docker call when stdin is empty', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs');
  expect(result.status).toBe(1);
  expect(docker.calls()).toEqual([]);
  expect(result.stderr).toContain('Nothing was deleted');
});

test('aborts on a wrong answer', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', [], {}, 'yes\n');
  expect(result.status).toBe(1);
  expect(docker.calls()).toEqual([]);
});

test('removes containers, volumes and images after typing purge', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', [], {}, 'purge\n');
  expect(result.status).toBe(0);
  expect(docker.calls()).toEqual([
    'compose --profile * down --volumes --remove-orphans',
    'image rm chronostasis-dev:local',
    'image rm chronostasis-e2e:local',
  ]);
});

test('--yes skips the prompt', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', ['--yes']);
  expect(result.status).toBe(0);
  expect(docker.calls()).toHaveLength(3);
});

test('image removal failure is not fatal', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', ['--yes'], {DOCKER_FAIL_ON: 'image'});
  expect(result.status).toBe(0);
});

test('rejects unknown arguments without a docker call', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', ['--volumes']);
  expect(result.status).toBe(2);
  expect(docker.calls()).toEqual([]);
});

test('ignores inherited Compose project selectors', () => {
  const docker = dockerFixture();
  const result = docker.run('purge.mjs', ['--yes'], {
    COMPOSE_PROJECT_NAME: 'other',
    COMPOSE_FILE: '/elsewhere/compose.yaml',
    COMPOSE_PROFILES: 'x',
    COMPOSE_ENV_FILES: '/elsewhere/.env',
  });
  expect(result.status).toBe(0);
  expect(docker.calls()).toHaveLength(3);
  for (const call of docker.calls()) expect(call).not.toContain('leaked');
});
