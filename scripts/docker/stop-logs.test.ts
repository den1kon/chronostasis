import {expect, test} from 'vitest';
import {dockerFixture} from './test-support';

test('stop removes containers but not volumes', () => {
  const docker = dockerFixture();
  const result = docker.run('stop.mjs');
  expect(result.status).toBe(0);
  expect(docker.calls()).toEqual(['compose --profile * down --remove-orphans']);
  expect(result.stdout).toContain('pnpm docker:purge');
});

test('logs follows the last 100 lines of all services', () => {
  const docker = dockerFixture();
  docker.run('logs.mjs');
  expect(docker.calls()).toEqual(['compose logs --follow --tail 100']);
});

test('logs accepts one service name', () => {
  const docker = dockerFixture();
  docker.run('logs.mjs', ['api']);
  expect(docker.calls()).toEqual(['compose logs --follow --tail 100 api']);
});

test.each([['--help'], ['-f'], ['api', 'web'], ['Api;']])(
  'logs rejects %j without calling docker',
  (...args) => {
    const docker = dockerFixture();
    const result = docker.run('logs.mjs', args);
    expect(result.status).toBe(2);
    expect(docker.calls()).toEqual([]);
  },
);
