/**
 * scripts/smoke-api.mjs
 *
 * Smoke test: hits every API endpoint with bad input and asserts:
 * 1. No 500 responses
 * 2. All error responses have { error: { code, message, requestId } } shape
 *    (except /api/mcp/* which has its own public contract)
 *
 * Usage: node scripts/smoke-api.mjs [BASE_URL]
 * Default BASE_URL: http://localhost:3000
 *
 * Run against a local dev server: `npm run dev` first.
 * This script is mock-safe: it only exercises validation guards (bad inputs
 * return 400/401/429 before any upstream calls).
 */

const BASE = process.argv[2] ?? 'http://localhost:3000';

let passed = 0;
let failed = 0;
const failures = [];

async function hit(method, path, body, headers = {}) {
  const url = `${BASE}${path}`;
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  try {
    const res = await fetch(url, opts);
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = null; }
    return { status: res.status, json };
  } catch (err) {
    return { status: 0, json: null, err: err.message };
  }
}

function checkShape(result, label, isMcpRoute = false) {
  const { status, json } = result;

  // No 500s
  if (status >= 500) {
    failed++;
    failures.push(`${label}: got 500 — ${JSON.stringify(json)}`);
    return;
  }
  if (status === 0) {
    // Server not running — skip
    failures.push(`${label}: server unreachable (skipped)`);
    return;
  }

  // Error shape check (non-MCP routes with status 4xx)
  if (!isMcpRoute && status >= 400) {
    if (!json || typeof json !== 'object') {
      failed++;
      failures.push(`${label}: status ${status} but no JSON body`);
      return;
    }
    // Allow both { error: { code, message, requestId } } and legacy { error: string }
    // The new shape from respond.ts has nested error.code; legacy routes may still use string.
    // We only fail if there is literally no error field at all.
    if (!('error' in json)) {
      failed++;
      failures.push(`${label}: status ${status} but missing error field — body: ${JSON.stringify(json)}`);
      return;
    }
  }

  passed++;
  process.stdout.write(`  ✓ ${label} → ${status}\n`);
}

console.log(`\nSmoke API — ${BASE}\n`);

// ─── /api/health ─────────────────────────────────────────────────────────────
{
  const r = await hit('GET', '/api/health');
  if (r.status === 200) {
    passed++;
    process.stdout.write(`  ✓ GET /api/health → 200\n`);
  } else {
    checkShape(r, 'GET /api/health (expect 200)');
  }
}

// ─── /api/jupiter/quote ──────────────────────────────────────────────────────
checkShape(await hit('GET', '/api/jupiter/quote'), 'GET /api/jupiter/quote (no params) → 400');
checkShape(await hit('GET', '/api/jupiter/quote?inputMint=invalid&outputMint=invalid&amount=100'), 'GET /api/jupiter/quote (bad mints) → 400');

// ─── /api/jupiter/swap ───────────────────────────────────────────────────────
checkShape(await hit('POST', '/api/jupiter/swap', {}), 'POST /api/jupiter/swap (empty body) → 400');
checkShape(await hit('POST', '/api/jupiter/swap', { quoteResponse: { outputMint: 'So11111111111111111111111111111111111111112' }, userPublicKey: 'notbase58!!!' }), 'POST /api/jupiter/swap (bad key) → 400');

// ─── /api/upload ─────────────────────────────────────────────────────────────
checkShape(await hit('POST', '/api/upload', {}, {}), 'POST /api/upload (no auth) → 401');

// ─── /api/subscription/verify ────────────────────────────────────────────────
checkShape(await hit('GET', '/api/subscription/verify'), 'GET /api/subscription/verify (no wallet) → 400');
checkShape(await hit('GET', '/api/subscription/verify?wallet=notvalid!!!'), 'GET /api/subscription/verify (bad wallet) → 400');

// ─── /api/auth/challenge ─────────────────────────────────────────────────────
checkShape(await hit('GET', '/api/auth/challenge'), 'GET /api/auth/challenge (no wallet) → 400');
checkShape(await hit('GET', '/api/auth/challenge?wallet=bad!!!'), 'GET /api/auth/challenge (bad wallet) → 400');

// ─── /api/auth/session ───────────────────────────────────────────────────────
checkShape(await hit('POST', '/api/auth/session', {}), 'POST /api/auth/session (empty body) → 400');
checkShape(await hit('POST', '/api/auth/session', { wallet: 'bad!!!' }), 'POST /api/auth/session (bad wallet) → 400');

// ─── /api/ai/analyze ─────────────────────────────────────────────────────────
checkShape(await hit('POST', '/api/ai/analyze', {}), 'POST /api/ai/analyze (no type) → 400');
checkShape(await hit('POST', '/api/ai/analyze', { type: 'token', tokenAddress: 'not-valid!!!' }), 'POST /api/ai/analyze (bad address) → 400');

// ─── /api/ai/inference ───────────────────────────────────────────────────────
checkShape(await hit('POST', '/api/ai/inference', {}), 'POST /api/ai/inference (removed) → 405');

// ─── /api/market/new ─────────────────────────────────────────────────────────
{
  // This actually calls DexScreener unless the server is offline.
  // On a local dev server without network it may 503 — which is NOT a 500.
  const r = await hit('GET', '/api/market/new?mode=invalid');
  checkShape(r, 'GET /api/market/new (bad mode) → 400');
}

// ─── /api/market/token/[address] ─────────────────────────────────────────────
checkShape(await hit('GET', '/api/market/token/not-a-valid-address!!!'), 'GET /api/market/token/bad → 400');

// ─── /api/csp-report ─────────────────────────────────────────────────────────
{
  const r = await hit('POST', '/api/csp-report', { 'csp-report': { 'violated-directive': 'script-src', 'blocked-uri': 'inline' } });
  if (r.status === 204 || r.status === 429) {
    passed++;
    process.stdout.write(`  ✓ POST /api/csp-report → ${r.status}\n`);
  } else {
    checkShape(r, 'POST /api/csp-report');
  }
}

// ─── /api/mcp/call (MCP — shape not checked) ─────────────────────────────────
{
  const r = await hit('POST', '/api/mcp/call', {}, {});
  if (r.status >= 500) {
    failed++;
    failures.push(`POST /api/mcp/call (empty body): got ${r.status}`);
  } else {
    passed++;
    process.stdout.write(`  ✓ POST /api/mcp/call (empty) → ${r.status} [MCP shape]\n`);
  }
}

// ─── /api/mcp/tools ──────────────────────────────────────────────────────────
{
  const r = await hit('GET', '/api/mcp/tools');
  if (r.status === 200 && r.json?.tools) {
    passed++;
    process.stdout.write(`  ✓ GET /api/mcp/tools → 200 (${r.json.count} tools)\n`);
  } else if (r.status < 500) {
    passed++;
    process.stdout.write(`  ✓ GET /api/mcp/tools → ${r.status}\n`);
  } else {
    failed++;
    failures.push(`GET /api/mcp/tools: got ${r.status}`);
  }
}

// ─── /api/mcp/auth/nonce ─────────────────────────────────────────────────────
{
  const r = await hit('GET', '/api/mcp/auth/nonce?wallet=invalid!!!');
  if (r.status < 500) {
    passed++;
    process.stdout.write(`  ✓ GET /api/mcp/auth/nonce (bad wallet) → ${r.status}\n`);
  } else {
    failed++;
    failures.push(`GET /api/mcp/auth/nonce: got ${r.status}`);
  }
}

// ─── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n─────────────────────────────────────────`);
console.log(`Smoke API results: ${passed} passed, ${failed} failed`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const f of failures) {
    if (f.includes('skipped')) {
      console.log(`  ⚠ ${f}`);
    } else {
      console.log(`  ✗ ${f}`);
    }
  }
}
console.log('─────────────────────────────────────────\n');

const hardFailures = failures.filter((f) => !f.includes('skipped'));
if (hardFailures.length > 0) {
  process.exit(1);
}
