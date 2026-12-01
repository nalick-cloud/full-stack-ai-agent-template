import { pathToFileURL } from 'node:url';

const owner = 'nalick-cloud';
const agentFile = '.github/agents/full-stack-developer.agent.md';
const fallbackInstructions = [
  'Act as a full-stack developer. Inspect the target repository instructions,',
  'architecture, package manifests, and nearby code before making changes.',
  'Follow its existing backend, frontend, API, data, security, and testing patterns.',
  'Implement the requested change across affected layers, add focused tests,',
  'run relevant checks, and report any limitations. Do not expose credentials',
  'or perform external or production actions without explicit authorization.',
].join(' ');

export async function invokeAgent({ target, title, body, token, fetchImpl = fetch }) {
  if (!new RegExp(`^${owner}/[A-Za-z0-9_.-]{1,100}$`, 'i').test(target ?? '')
      || ['.', '..'].includes(target.split('/')[1])) {
    throw new Error(`Target must be a repository under ${owner}.`);
  }
  if (!title?.trim() || title.length > 256 || !body?.trim() || body.length > 60000) {
    throw new Error('Provide a non-empty title (max 256 characters) and task (max 60000).');
  }
  if (!token?.trim()) throw new Error('COPILOT_AGENT_TOKEN is required.');

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const api = `https://api.github.com/repos/${target}`;
  const repo = await fetchImpl(api, { headers });
  if (!repo.ok) throw new Error(`Cannot access target repository (HTTP ${repo.status}).`);
  const metadata = await repo.json();
  if (typeof metadata.full_name !== 'string'
      || metadata.full_name.toLowerCase() !== target.toLowerCase()) {
    throw new Error('Target repository resolved to a different repository.');
  }
  if (typeof metadata.default_branch !== 'string' || !metadata.default_branch) {
    throw new Error('Target repository has no default branch.');
  }

  const profile = await fetchImpl(`${api}/contents/${agentFile}`, { headers });
  if (!profile.ok && profile.status !== 404) {
    throw new Error(`Cannot inspect target agent profile (HTTP ${profile.status}).`);
  }
  const assignment = {
    target_repo: target,
    base_branch: metadata.default_branch,
    ...(profile.ok
      ? { custom_agent: 'full-stack-developer' }
      : { custom_instructions: fallbackInstructions }),
  };

  let response;
  try {
    response = await fetchImpl(`${api}/issues`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        body,
        assignees: ['copilot-swe-agent[bot]'],
        agent_assignment: assignment,
      }),
    });
  } catch {
    throw new Error('Issue creation outcome is unknown. Check the target repository before retrying.');
  }
  if (!response.ok) {
    throw new Error(`Issue creation failed (HTTP ${response.status}). Check the target before retrying.`);
  }
  let issue;
  try {
    issue = await response.json();
  } catch {
    throw new Error('Issue creation returned an invalid response. Check the target before retrying.');
  }
  if (!Number.isSafeInteger(issue.number) || issue.number <= 0) {
    throw new Error('Issue creation returned no valid issue number. Check the target before retrying.');
  }
  const url = `https://github.com/${target}/issues/${issue.number}`;
  if (!issue.assignees?.some((assignee) => assignee.login === 'copilot-swe-agent[bot]')) {
    throw new Error(`Issue created at ${url}, but Copilot assignment was not confirmed.`);
  }
  return { url, usesCustomAgent: profile.ok };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await invokeAgent({
      target: process.env.TARGET_REPOSITORY,
      title: process.env.ISSUE_TITLE,
      body: process.env.ISSUE_BODY,
      token: process.env.COPILOT_AGENT_TOKEN,
    });
    console.log(`Created and assigned ${result.url} (${result.usesCustomAgent ? 'custom agent' : 'full-stack instructions'}).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
