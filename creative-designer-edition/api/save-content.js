const fs = require('fs');
const path = require('path');
const {
  getAuthConfig,
  getSession,
  isSameOrigin,
  sendJson,
  readJsonBody,
} = require('./_security');

async function commitContentToGitHub(fileContent) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO || 'yourusername/my-creative-portfolio';
  const branch = process.env.GITHUB_BRANCH || 'main';
  const apiUrl = `https://api.github.com/repos/${repo}/contents/js/content.js`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Hassaan-Portfolio-Admin',
    'Content-Type': 'application/json',
  };

  let existingSha;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
  if (getRes.ok) {
    const info = await getRes.json();
    existingSha = info.sha;
  } else if (getRes.status !== 404) {
    const txt = await getRes.text();
    throw new Error(`GitHub lookup failed (${getRes.status}): ${txt}`);
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: 'Update portfolio content via Studio Admin',
      content: Buffer.from(fileContent, 'utf8').toString('base64'),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const txt = await putRes.text();
    throw new Error(`GitHub commit failed (${putRes.status}): ${txt}`);
  }
  const result = await putRes.json();
  return result.commit?.sha || '';
}

module.exports = async function saveContentHandler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  if (!isSameOrigin(req)) {
    return sendJson(res, 403, { ok: false, error: 'Cross-origin request blocked' });
  }

  const cfg = getAuthConfig();
  if (!cfg.configured) {
    return sendJson(res, 503, { ok: false, error: 'Admin authentication is not configured yet.' });
  }

  const session = getSession(req, cfg);
  if (!session) {
    return sendJson(res, 401, { ok: false, error: 'Session expired. Please sign in again.' });
  }

  let payload;
  try {
    payload = await readJsonBody(req, 12 * 1024 * 1024);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.projects)) {
    return sendJson(res, 400, { ok: false, error: 'Invalid site payload' });
  }

  const out = `/* Managed via Admin Panel (admin.html) */\nwindow.SITE = ${JSON.stringify(payload, null, 2)};\n`;

  if (cfg.isLocal) {
    fs.writeFileSync(path.join(process.cwd(), 'js', 'content.js'), out, 'utf8');
    return sendJson(res, 200, { ok: true, mode: 'local', savedToDisk: true });
  }

  if (!process.env.GITHUB_TOKEN) {
    return sendJson(res, 503, {
      ok: false,
      error: 'Missing GITHUB_TOKEN environment variable on Vercel. Add GITHUB_TOKEN to save directly from Vercel, or use "Download content.js".',
    });
  }

  try {
    const commitSha = await commitContentToGitHub(out);
    return sendJson(res, 200, { ok: true, mode: 'github', commitSha });
  } catch (err) {
    return sendJson(res, 502, { ok: false, error: err.message });
  }
};
