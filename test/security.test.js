const test = require("node:test");
const assert = require("node:assert/strict");

const { createRateLimiter } = require("../lib/rateLimit");
const { checkJwtSecret, securityHeaders } = require("../lib/security");

function fakeRes() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    removeHeader(name) { delete this.headers[name]; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

test("rate limiter bloqueia após o limite e libera depois da janela", () => {
  let time = 1000;
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 3,
    message: "muitas tentativas",
    now: () => time
  });
  const req = { ip: "1.2.3.4" };

  for (let i = 0; i < 3; i += 1) {
    let passed = false;
    limiter(req, fakeRes(), () => { passed = true; });
    assert.equal(passed, true);
  }

  const blocked = fakeRes();
  let passed = false;
  limiter(req, blocked, () => { passed = true; });

  assert.equal(passed, false);
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.body.message, "muitas tentativas");
  assert.ok(Number(blocked.headers["Retry-After"]) > 0);

  // outro IP não é afetado
  let otherPassed = false;
  limiter({ ip: "9.9.9.9" }, fakeRes(), () => { otherPassed = true; });
  assert.equal(otherPassed, true);

  time += 60_001;
  let afterWindow = false;
  limiter(req, fakeRes(), () => { afterWindow = true; });
  assert.equal(afterWindow, true);
});

test("checkJwtSecret só exige segredo forte em produção", () => {
  assert.equal(checkJwtSecret("curta", "development"), null);
  assert.ok(checkJwtSecret("curta", "production"));
  assert.ok(checkJwtSecret("troque-esta-chave-por-uma-chave-forte", "production"));
  assert.equal(checkJwtSecret("x".repeat(48), "production"), null);
});

test("securityHeaders define CSP e cabeçalhos básicos", () => {
  const res = fakeRes();
  let called = false;

  securityHeaders({}, res, () => { called = true; });

  assert.equal(called, true);
  assert.match(res.headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
  assert.equal(res.headers["X-Frame-Options"], "DENY");
});
