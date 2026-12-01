import assert from 'node:assert/strict';
import test from 'node:test';
import { invokeAgent } from './invoke-full-stack-agent.mjs';

const options = { target: 'nalick-cloud/example', title: 'Build feature', body: 'Details', token: 'test-token' };

function mockApi(profileStatus = 200, assignees = [{ login: 'copilot-swe-agent[bot]' }]) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (calls.length === 1) return new Response(JSON.stringify({ full_name: options.target, default_branch: 'develop' }));
    if (calls.length === 2) return new Response(null, { status: profileStatus });
    return new Response(JSON.stringify({ number: 12, assignees }), { status: 201 });
  };
  return { calls, fetchImpl };
}

test('creates an issue with the target repository custom agent', async () => {
  const { calls, fetchImpl } = mockApi();
  const result = await invokeAgent({ ...options, fetchImpl });
  const payload = JSON.parse(calls[2].init.body);
  assert.equal(result.url, 'https://github.com/nalick-cloud/example/issues/12');
  assert.equal(payload.agent_assignment.custom_agent, 'full-stack-developer');
  assert.equal(payload.agent_assignment.base_branch, 'develop');
  assert.equal(payload.agent_assignment.target_repo, options.target);
});

test('uses full-stack instructions when the target has no agent profile', async () => {
  const { calls, fetchImpl } = mockApi(404);
  const result = await invokeAgent({ ...options, fetchImpl });
  const payload = JSON.parse(calls[2].init.body);
  assert.equal(result.usesCustomAgent, false);
  assert.match(payload.agent_assignment.custom_instructions, /full-stack developer/);
  assert.equal(payload.agent_assignment.custom_agent, undefined);
});

test('rejects invalid targets and refuses to create an issue if profile lookup fails', async () => {
  await assert.rejects(invokeAgent({ ...options, target: 'other/example' }), /Target must/);
  await assert.rejects(invokeAgent({ ...options, target: 'nalick-cloud/..' }), /Target must/);
  const { calls, fetchImpl } = mockApi(403);
  await assert.rejects(invokeAgent({ ...options, fetchImpl }), /HTTP 403/);
  assert.equal(calls.length, 2);
});

test('reports created issue when assignment was not confirmed', async () => {
  const { fetchImpl } = mockApi(200, []);
  await assert.rejects(invokeAgent({ ...options, fetchImpl }), /issues\/12.*not confirmed/);
});

test('does not retry an uncertain issue creation', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return new Response(JSON.stringify({ full_name: options.target, default_branch: 'main' }));
    if (calls === 2) return new Response(null, { status: 404 });
    throw new Error('connection lost');
  };
  await assert.rejects(invokeAgent({ ...options, fetchImpl }), /outcome is unknown/);
  assert.equal(calls, 3);
});

test('rejects a repository that resolves outside the requested target', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({
    full_name: 'other/example',
    default_branch: 'main',
  }));
  await assert.rejects(invokeAgent({ ...options, fetchImpl }), /different repository/);
});

test('reports issue API failures without retrying', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return new Response(JSON.stringify({ full_name: options.target, default_branch: 'main' }));
    if (calls === 2) return new Response(null, { status: 404 });
    return new Response(null, { status: 403 });
  };
  await assert.rejects(invokeAgent({ ...options, fetchImpl }), /HTTP 403/);
  assert.equal(calls, 3);
});
