const {
  hashPassword,
  verifyPassword,
  sha256Equal,
  getAuthConfig,
  saveLocalPasswordHash,
  issueChallenge,
  consumeChallenge,
  getClientIp,
  checkRateLimit,
  recordFailure,
  clearFailures,
  getSession,
  buildSessionCookie,
  isSameOrigin,
  sendJson,
  readJsonBody,
  sleep,
} = require('./_security');

async function upsertVercelPasswordHash(newHash) {
  const token = process.env.VERCEL_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  const teamId = process.env.VERCEL_TEAM_ID;
  const qs = teamId ? `upsert=true&teamId=${encodeURIComponent(teamId)}` : 'upsert=true';
  const res = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/env?${qs}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      key: 'ADMIN_PASSWORD_HASH',
      value: newHash,
      type: 'encrypted',
      target: ['production', 'preview', 'development'],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vercel API error (${res.status}): ${errText}`);
  }

  let redeployed = false;
  if (process.env.VERCEL_DEPLOY_HOOK_URL) {
    try {
      const hookRes = await fetch(process.env.VERCEL_DEPLOY_HOOK_URL, { method: 'POST' });
      redeployed = hookRes.ok;
    } catch {}
  }
  return { redeployed };
}

module.exports = async function authHandler(req, res) {
  const cfg = getAuthConfig();

  if (req.method === 'GET') {
    const session = getSession(req, cfg);
    const challenge = cfg.configured ? issueChallenge(cfg.secret) : null;
    return sendJson(res, 200, {
      ok: true,
      configured: cfg.configured,
      isLocal: cfg.isLocal,
      authenticated: Boolean(session),
      email: session ? session.email : null,
      hasGitHubSync: cfg.hasGitHubSync,
      hasVercelEnvSync: cfg.hasVercelEnvSync,
      challenge,
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  if (!isSameOrigin(req)) {
    return sendJson(res, 403, { ok: false, error: 'Cross-origin request blocked' });
  }

  let body;
  try {
    body = await readJsonBody(req, 64 * 1024);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const action = String(body.action || '');

  if (action === 'logout') {
    return sendJson(
      res,
      200,
      { ok: true, authenticated: false },
      { 'Set-Cookie': buildSessionCookie('', cfg, req, true) }
    );
  }

  if (!cfg.configured) {
    return sendJson(res, 503, {
      ok: false,
      error: 'Admin environment variables (ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET) are not configured on Vercel yet.',
    });
  }

  const ip = getClientIp(req);

  if (action === 'login') {
    const rateKey = `login:${ip}`;
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      return sendJson(
        res,
        429,
        {
          ok: false,
          error: `Too many failed attempts. Try again in ${limit.retryAfterSec}s.`,
          retryAfterSec: limit.retryAfterSec,
          challenge: issueChallenge(cfg.secret),
        },
        { 'Retry-After': String(limit.retryAfterSec) }
      );
    }

    // Honeypot trap against automated bots
    if (body.website && String(body.website).trim() !== '') {
      recordFailure(rateKey);
      await sleep(500);
      return sendJson(res, 403, {
        ok: false,
        error: 'Automated submission blocked.',
        challenge: issueChallenge(cfg.secret),
      });
    }

    const captchaOk = consumeChallenge(body.challengeToken, body.challengeAnswer, cfg.secret);
    if (!captchaOk) {
      recordFailure(rateKey);
      return sendJson(res, 400, {
        ok: false,
        error: 'Incorrect security check answer. Please solve the new challenge.',
        challenge: issueChallenge(cfg.secret),
      });
    }

    const emailInput = String(body.email || '').trim().toLowerCase();
    const expectedEmail = cfg.email.toLowerCase();
    const emailMatches = sha256Equal(emailInput, expectedEmail);
    const passwordMatches = verifyPassword(String(body.password || ''), cfg.passwordStore);

    if (!emailMatches || !passwordMatches) {
      const rec = recordFailure(rateKey);
      await sleep(350);
      const lockedMsg = rec.lockUntil && rec.lockUntil > Date.now()
        ? ` Account temporarily locked for ${Math.ceil((rec.lockUntil - Date.now()) / 1000)}s.`
        : '';
      return sendJson(res, 401, {
        ok: false,
        error: `Invalid email or password.${lockedMsg}`,
        challenge: issueChallenge(cfg.secret),
      });
    }

    clearFailures(rateKey);
    return sendJson(
      res,
      200,
      {
        ok: true,
        authenticated: true,
        email: cfg.email,
        isLocal: cfg.isLocal,
        hasGitHubSync: cfg.hasGitHubSync,
        hasVercelEnvSync: cfg.hasVercelEnvSync,
      },
      { 'Set-Cookie': buildSessionCookie(cfg.email, cfg, req, false) }
    );
  }

  if (action === 'reset-password') {
    const session = getSession(req, cfg);
    if (!session) {
      return sendJson(res, 401, { ok: false, error: 'You must be signed in to change your password.' });
    }

    const resetKey = `reset:${ip}`;
    const limit = checkRateLimit(resetKey);
    if (!limit.allowed) {
      return sendJson(res, 429, {
        ok: false,
        error: `Too many password reset attempts. Wait ${limit.retryAfterSec}s.`,
      });
    }

    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!verifyPassword(currentPassword, cfg.passwordStore)) {
      recordFailure(resetKey);
      await sleep(350);
      return sendJson(res, 401, { ok: false, error: 'Current password is incorrect.' });
    }

    if (newPassword.length < 10 || !/[A-Za-z]/.test(newPassword) || !/[0-9!@#$%^&*()_+\-=[\]{};':",.<>/?]/.test(newPassword)) {
      return sendJson(res, 400, {
        ok: false,
        error: 'New password must be at least 10 characters and include letters plus a number or symbol.',
      });
    }

    if (newPassword !== confirmPassword) {
      return sendJson(res, 400, { ok: false, error: 'New password and confirmation do not match.' });
    }

    clearFailures(resetKey);
    const newHash = hashPassword(newPassword);

    if (cfg.isLocal) {
      saveLocalPasswordHash(newHash);
      const refreshedCfg = getAuthConfig();
      return sendJson(
        res,
        200,
        { ok: true, mode: 'local', message: 'Password updated. Use your new password next time you sign in.' },
        { 'Set-Cookie': buildSessionCookie(session.email, refreshedCfg, req, false) }
      );
    }

    if (cfg.hasVercelEnvSync) {
      try {
        const { redeployed } = await upsertVercelPasswordHash(newHash);
        return sendJson(res, 200, {
          ok: true,
          mode: 'vercel-env',
          redeployed,
          message: redeployed
            ? 'Password updated, it will be reflected soon.'
            : 'Password updated. Please trigger a redeploy in settings for it to take effect.',
        });
      } catch (err) {
        return sendJson(res, 502, { ok: false, error: err.message });
      }
    }

    return sendJson(res, 200, {
      ok: true,
      mode: 'manual-env',
      generatedHash: newHash,
      message: 'New secure hash generated. Paste this value into ADMIN_PASSWORD_HASH in Vercel Environment Variables and redeploy.',
    });
  }

  return sendJson(res, 400, { ok: false, error: 'Unknown action' });
};
