import {expect, test} from 'vitest';
import {dockerFixture} from './test-support';

test('runs compose up --build --detach --wait', () => {
  const docker = dockerFixture();
  const result = docker.run('start.mjs');
  expect(result.status).toBe(0);
  expect(docker.calls()).toContain('compose up --build --detach --wait');
});

test('prints web, health and postgres endpoints for custom ports', () => {
  const docker = dockerFixture();
  const result = docker.run('start.mjs', [], {
    WEB_PORT: '5199',
    POSTGRES_PORT: '5599',
  });
  expect(result.stdout).toContain('http://localhost:5199');
  expect(result.stdout).toContain('http://localhost:5199/api/health');
  expect(result.stdout).toContain('127.0.0.1:5599');
});

test('falls back to 5173 and 5433 for empty ports', () => {
  const docker = dockerFixture();
  const result = docker.run('start.mjs', [], {WEB_PORT: '', POSTGRES_PORT: ''});
  expect(result.stdout).toContain('http://localhost:5173');
  expect(result.stdout).toContain('127.0.0.1:5433');
});

test('shows service status after a successful start', () => {
  const docker = dockerFixture();
  docker.run('start.mjs');
  expect(docker.calls()).toContain('compose ps');
});

test('propagates a failed start and points to logs', () => {
  const docker = dockerFixture();
  const result = docker.run('start.mjs', [], {DOCKER_FAIL_ON: '--wait'});
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('pnpm docker:logs');
  expect(docker.calls()).not.toContain('compose ps');
});
