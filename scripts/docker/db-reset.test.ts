import {expect, test} from 'vitest';
import {dockerFixture} from './test-support';

test('aborts without a docker call when declined', () => {
  const docker = dockerFixture();
  const result = docker.run('db-reset.mjs', [], {}, 'no\n');
  expect(result.status).toBe(1);
  expect(docker.calls()).toEqual([]);
});

test('runs the reset sequence in order after typing reset', () => {
  const docker = dockerFixture();
  const result = docker.run('db-reset.mjs', [], {}, 'reset\n');
  expect(result.status).toBe(0);
  expect(docker.calls()).toEqual([
    'compose up --detach --wait db',
    'compose stop api web',
    'compose exec -T db psql -U chronostasis -d postgres -v ON_ERROR_STOP=1 -c DROP DATABASE IF EXISTS chronostasis WITH (FORCE) -c CREATE DATABASE chronostasis',
    'compose run --rm db-init',
    'compose up --detach --wait',
  ]);
});

test('ignores the host DATABASE_URL', () => {
  const docker = dockerFixture();
  docker.run('db-reset.mjs', ['--yes'], {
    DATABASE_URL: 'postgresql://prod/x',
  });
  for (const call of docker.calls()) {
    expect(call).not.toContain('prod');
    expect(call).not.toContain('DATABASE_URL');
  }
});

test('stops at the first failing step and says how to recover', () => {
  const docker = dockerFixture();
  const result = docker.run('db-reset.mjs', ['--yes'], {
    DOCKER_FAIL_ON: 'exec',
  });
  expect(result.status).not.toBe(0);
  expect(docker.calls()).toHaveLength(3);
  expect(result.stderr).toContain('pnpm docker:start');
});
