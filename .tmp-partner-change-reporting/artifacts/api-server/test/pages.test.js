// Verify the React entry documents, route compatibility, privacy boundaries, and consent date limits.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {buildEndCardMarkup} from '../../../docs/videos/engine.mjs';
import {api} from '../../partner-change-reporting/src/api.ts';
import {ApiSpecificationPanel} from '../../partner-change-reporting/src/pages/ApiPage.tsx';
import {RemoteRequestRunner} from '../../partner-change-reporting/src/useRemote.ts';

const requirePartner = createRequire(
  new URL('../../partner-change-reporting/package.json', import.meta.url),
);
const React = requirePartner('react');
const {createElement} = React;
const {renderToStaticMarkup} = requirePartner('react-dom/server');

const appPath = file =>
  new URL(`../../partner-change-reporting/${file}`, import.meta.url);
const readApp = file => readFileSync(appPath(file), 'utf8');
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

for (const [file, title] of [
  ['index.html', 'Partner reporting | Benefits agency'],
  ['consent.html', 'Your sharing choices | Benefits agency'],
]) {
  test(`${file} mounts the shared React application`, () => {
    const html = readApp(file);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /name="viewport"/);
    assert.match(html, /<div id="root"><\/div>/);
    assert.match(
      html,
      /<script type="module" src="\/src\/main\.tsx"><\/script>/,
    );
    assert.match(
      html,
      new RegExp(
        `<title>${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`,
      ),
    );
    assert.doesNotMatch(
      html,
      /<script(?![^>]*\bsrc=)/i,
      'entry pages must not contain inline application scripts',
    );
  });
}

test('the person portal keeps its existing URL and uses the live consent flow', () => {
  const app = readApp('src/App.tsx');
  const person = readApp('src/pages/PersonPage.tsx');
  assert.match(app, /pathname === ['"]\/consent\.html['"]/);
  assert.match(app, /pathname === ['"]\/consent['"]/);
  assert.match(app, /const personRoute = isConsentPath\(location\)/);
  assert.match(person, /api\s*\.personSession\(\)/);
  assert.match(person, /api\s*\.personSignIn/);
  assert.match(person, /api\s*\.personConsents/);
  assert.match(person, /api\s*\.personVerificationStatus/);
  assert.match(person, /panel-person-verification-status/);
  assert.match(person, /api\s*\.giveConsent/);
  assert.match(person, /api\s*\.personRevoke/);
  assert.match(person, /api\s*\.personSignOut/);
  assert.doesNotMatch(
    person,
    /Medicaid status: met/i,
    'the portal must render monthly verification status from the live API, not hardcoded sample outcomes',
  );
});

test('temporary design previews and the old static consent page are removed', () => {
  assert.equal(existsSync(appPath('design-options.html')), false);
  assert.equal(existsSync(appPath('public/consent.html')), false);
  for (const file of ['data.js', 'dom.js', 'main.js', 'design-options.css']) {
    assert.equal(
      existsSync(appPath(`src/design-options/${file}`)),
      false,
      `${file} should be removed`,
    );
  }
});

test('the application has no browser partner signer, demo credentials, or unsafe HTML insertion', () => {
  const sourceFiles = [
    'src/App.tsx',
    'src/api.ts',
    'src/components.tsx',
    'src/useRemote.ts',
    'src/pages/AdminPages.tsx',
    'src/pages/ApiPage.tsx',
    'src/pages/ConsentsPage.tsx',
    'src/pages/LedgerPage.tsx',
    'src/pages/MonthlyPage.tsx',
    'src/pages/PersonPage.tsx',
    'src/pages/QueuePage.tsx',
  ];
  const source = sourceFiles.map(readApp).join('\n');
  assert.doesNotMatch(
    source,
    /\/v1\/demo\/credentials|privateKeySeed|UNREGISTERED_TEST_SEED|signing tester/i,
  );
  assert.doesNotMatch(
    source,
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML/i,
  );
  assert.doesNotMatch(
    source,
    /C-100[123]|C-9999/,
    'production UI must not suggest sample case numbers',
  );
  assert.match(
    readApp('src/pages/ApiPage.tsx'),
    /useRemote\(signal\s*=>\s*api\.openapi\(signal\),\s*\[\]\)/,
    'the API directory must load its specification through the cancellable remote loader',
  );
  assert.match(readApp('src/pages/QueuePage.tsx'), /responseDue/);
});

test('partner onboarding explains the signed submission flow without publishing test credentials', () => {
  const page = readApp('src/pages/ApiPage.tsx');
  assert.match(page, /id="partner-onboarding"/);
  assert.match(page, /approved\s+HTTPS staging origin/);
  assert.match(page, /PEM-encoded public key/);
  assert.match(page, /RFC 8785/);
  assert.match(page, /RFC 9421/);
  assert.match(page, /RFC 9530/);
  assert.match(page, /\/v1\/activity-certifications/);
  assert.match(page, /\/v1\/exemption-claims/);
  assert.match(page, /pending_review/);
  assert.doesNotMatch(page, /https?:\/\/|C-100[123]|PRIVATE KEY-----/);
});

test('the API directory loads the live specification with a read-only request', async () => {
  const originalFetch = globalThis.fetch;
  const runner = new RemoteRequestRunner();
  const specification = {
    openapi: '3.1.0',
    info: {title: 'Partner API'},
    paths: {'/v1/reports': {post: {summary: 'Submit a report'}}},
  };
  const state = {data: null, error: '', loading: false};
  let request;
  globalThis.fetch = async (input, init) => {
    request = {input, init};
    return new Response(JSON.stringify(specification), {
      headers: {'content-type': 'application/json'},
    });
  };

  try {
    runner.start(signal => api.openapi(signal), {
      onStart: () => {
        state.loading = true;
        state.error = '';
      },
      onSuccess: result => {
        state.data = result;
      },
      onFailure: error => {
        state.error = error instanceof Error ? error.message : String(error);
      },
      onSettled: () => {
        state.loading = false;
      },
    });
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(request.input, '/openapi.json');
    assert.equal(request.init.method, 'GET');
    assert.equal(request.init.credentials, 'same-origin');
    assert.equal(request.init.body, undefined);
    assert.ok(request.init.signal instanceof AbortSignal);
    assert.deepEqual(state.data, specification);
    assert.equal(state.error, '');
    assert.equal(state.loading, false);
  } finally {
    runner.invalidate();
    globalThis.fetch = originalFetch;
  }
});

test('the API directory explains a failed load and retries the specification', async () => {
  const page = readApp('src/pages/ApiPage.tsx');
  assert.match(
    page,
    /<ApiSpecificationPanel[\s\S]*?error=\{remote\.error\}[\s\S]*?reload=\{remote\.reload\}/,
    'the API page must pass the request error and retry callback to its panel',
  );
  assert.match(
    page,
    /error\s*\?\s*\(\s*<ErrorState\s+message=\{error\}\s+retry=\{reload\}\s*\/>/,
    'the API panel must show the request error and connect retry to reload',
  );
  assert.match(
    page,
    /data-testid="list-api-operations"[\s\S]*?rows\.map\(\(\{path, method, operation\}/,
    'the API page must render operations from the loaded specification',
  );
  const components = readApp('src/components.tsx');
  assert.match(
    components,
    /export function ErrorState\([\s\S]*?<Notice tone="error">[\s\S]*?<span>\{message\}<\/span>[\s\S]*?<button[\s\S]*?onClick=\{retry\}[\s\S]*?data-testid="button-retry"[\s\S]*?>\s*Try again\s*<\/button>/,
    'the page error must be announced and provide a retry button wired to reload',
  );
  assert.match(
    components,
    /role=\{silent \? undefined : tone === 'error' \? 'alert' : 'status'\}/,
    'the error notice must be announced as an alert',
  );

  const originalReact = globalThis.React;
  globalThis.React = React;
  try {
    const errorMarkup = renderToStaticMarkup(
      createElement(ApiSpecificationPanel, {
        data: null,
        error: 'API directory unavailable',
        reload: () => {},
      }),
    );
    assert.match(errorMarkup, /API directory unavailable/);
    assert.match(errorMarkup, /data-testid="button-retry"/);
  } finally {
    if (originalReact === undefined) delete globalThis.React;
    else globalThis.React = originalReact;
  }

  const originalFetch = globalThis.fetch;
  const runner = new RemoteRequestRunner();
  const specification = {
    openapi: '3.1.0',
    info: {title: 'Partner API'},
    paths: {'/v1/reports': {post: {summary: 'Submit a report'}}},
  };
  const state = {data: null, error: '', loading: false};
  const requests = [];
  globalThis.fetch = async (input, init) => {
    requests.push({input, init});
    if (requests.length === 1)
      return new Response(
        JSON.stringify({error: 'API directory unavailable'}),
        {
          status: 503,
          headers: {'content-type': 'application/json'},
        },
      );
    return new Response(JSON.stringify(specification), {
      headers: {'content-type': 'application/json'},
    });
  };
  const handlers = {
    onStart: () => {
      state.loading = true;
      state.error = '';
    },
    onSuccess: result => {
      state.data = result;
    },
    onFailure: error => {
      state.error = error instanceof Error ? error.message : String(error);
    },
    onSettled: () => {
      state.loading = false;
    },
  };
  const loadSpecification = () =>
    runner.start(signal => api.openapi(signal), handlers);
  const flushRequest = async () => {
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
  };

  try {
    loadSpecification();
    await flushRequest();

    assert.equal(requests.length, 1);
    assert.equal(requests[0].input, '/openapi.json');
    assert.equal(state.error, 'API directory unavailable');
    assert.equal(state.loading, false);
    assert.equal(state.data, null);

    let retryCount = 0;
    const retry = () => {
      retryCount += 1;
      runner.invalidate();
      loadSpecification();
    };
    retry();
    await flushRequest();

    assert.equal(retryCount, 1);
    assert.equal(requests.length, 2);
    assert.equal(requests[1].input, '/openapi.json');
    assert.notEqual(requests[1].init.signal, requests[0].init.signal);
    assert.equal(requests[1].init.signal.aborted, false);
    assert.equal(state.error, '');
    assert.equal(state.loading, false);
    assert.deepEqual(state.data, specification);
    assert.equal(
      state.data.paths['/v1/reports'].post.summary,
      'Submit a report',
    );
  } finally {
    runner.invalidate();
    globalThis.fetch = originalFetch;
  }
});

test('the API directory cancels an in-flight specification request', async () => {
  const originalFetch = globalThis.fetch;
  const runner = new RemoteRequestRunner();
  const state = {data: null, error: '', loading: false};
  let requestSignal;
  globalThis.fetch = (_input, init) => {
    requestSignal = init.signal;
    return new Promise((_resolve, reject) => {
      const abortError = new DOMException(
        'The request was aborted.',
        'AbortError',
      );
      init.signal.addEventListener('abort', () => reject(abortError), {
        once: true,
      });
    });
  };

  try {
    const cancel = runner.start(signal => api.openapi(signal), {
      onStart: () => {
        state.loading = true;
        state.error = '';
      },
      onSuccess: result => {
        state.data = result;
      },
      onFailure: error => {
        state.error = error instanceof Error ? error.message : String(error);
      },
      onSettled: () => {
        state.loading = false;
      },
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(requestSignal instanceof AbortSignal);
    assert.equal(requestSignal.aborted, false);

    cancel();
    assert.equal(requestSignal.aborted, true);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(state.data, null);
    assert.equal(state.error, '');
    assert.equal(state.loading, true);
  } finally {
    runner.invalidate();
    globalThis.fetch = originalFetch;
  }
});

test('the API directory renders malformed OpenAPI values as safe text', () => {
  const markupLike =
    '<img src=x onerror="alert(1)"><a href="javascript:alert(2)">Click</a>';
  const cyclicOperation = {summary: 'Cycle-safe summary'};
  cyclicOperation.details = cyclicOperation;
  const originalReact = globalThis.React;
  globalThis.React = React;
  try {
    const html = renderToStaticMarkup(
      createElement(ApiSpecificationPanel, {
        data: {
          openapi: markupLike,
          info: {title: markupLike, version: {unexpected: true}},
          paths: {
            [`/${markupLike}`]: {
              get: {summary: markupLike, description: markupLike},
              post: null,
              put: 'unexpected operation',
              patch: [markupLike],
              delete: {summary: false, description: markupLike},
              head: cyclicOperation,
              options: {summary: Number.NaN, description: markupLike},
            },
            '/null-methods': null,
            '/array-methods': [],
            '/primitive-methods': 42,
          },
        },
        reload: () => {},
      }),
    );

    assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
    assert.match(html, /&lt;a href=&quot;javascript:alert\(2\)&quot;&gt;Click/);
    assert.match(html, /version Not provided/);
    assert.match(html, /No summary available\./);
    assert.match(html, /Operation details unavailable\./);
    assert.doesNotMatch(html, /<img\b|<svg\b|<script\b|<iframe\b/i);

    const anchors = [...html.matchAll(/<a\b[^>]*>/gi)].map(
      ([anchor]) => anchor,
    );
    assert.deepEqual(anchors, [
      '<a class="usa-button usa-button--outline" href="/openapi.json" target="_blank" rel="noopener noreferrer" data-testid="link-open-openapi">',
    ]);
    assert.equal((html.match(/<article\b/g) ?? []).length, 7);
    assert.equal((html.match(/<details\b/g) ?? []).length, 7);
  } finally {
    if (originalReact === undefined) delete globalThis.React;
    else globalThis.React = originalReact;
  }
});

const MISLEADING_STATUS =
  /\b(?:practice|test|demo)\s+(?:system|site|service|environment|mode)\b|\b(?:sample|test|demo)\s+(?:records?|data|content)\b|\b(?:every|all)\s+(?:case|record|organization|key)s?\b[^.\n!?]{0,80}\b(?:are|is|contain|contains|have|has)\b[^.\n!?]{0,40}\b(?:sample|test|demo)\b|\b(?:service|site|database)\b[^.\n!?]{0,80}\b(?:are|is|contain|contains|have|has)\b[^.\n!?]{0,40}\b(?:practice|sample|test|demo)\b/i;

test('user-facing app copy avoids unsupported service or record status claims', () => {
  for (const file of [
    'index.html',
    'consent.html',
    'src/App.tsx',
    'src/pages/PersonPage.tsx',
  ]) {
    assert.doesNotMatch(
      readApp(file),
      MISLEADING_STATUS,
      `${file} must not overstate service or record status`,
    );
  }
  const instructions = read('../../../docs/videos/README.md');
  assert.doesNotMatch(
    instructions,
    MISLEADING_STATUS,
    'walkthrough instructions must not assert a service or database status',
  );
});

test('person consent durations stay within the server 365-day limit', t => {
  const person = readApp('src/pages/PersonPage.tsx');
  const match = person.match(
    /function datePlus\(months: number\) \{[\s\S]*?\n\}/,
  );
  assert.ok(match, 'datePlus must exist in the person consent portal');
  const source = match[0].replace(
    'function datePlus(months: number)',
    'function datePlus(months)',
  );
  const datePlus = new Function(
    'months',
    `${source}\nreturn datePlus(months);`,
  );
  const days = (start, end) =>
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
    86400000;
  const cases = [
    [
      '2027-08-31T12:00:00Z',
      {3: '2027-11-30', 6: '2028-02-29', 12: '2028-08-30'},
    ],
    [
      '2028-02-29T12:00:00Z',
      {3: '2028-05-29', 6: '2028-08-29', 12: '2029-02-28'},
    ],
    [
      '2026-12-05T12:00:00Z',
      {3: '2027-03-05', 6: '2027-06-05', 12: '2027-12-05'},
    ],
  ];
  for (const [now, expected] of cases) {
    t.mock.timers.enable({apis: ['Date'], now: Date.parse(now)});
    try {
      for (const months of [3, 6, 12]) {
        const end = datePlus(months);
        assert.equal(end, expected[months], `${now} plus ${months} months`);
        assert.ok(
          days(now.slice(0, 10), end) <= 365,
          `${end} must stay within 365 days`,
        );
      }
    } finally {
      t.mock.timers.reset();
    }
  }
});

test('generated walkthrough end-card copy avoids unsupported service status claims', () => {
  const markup = buildEndCardMarkup(
    'https://example.org/path',
    'Next walkthrough',
  );
  assert.match(markup, /Try it yourself/);
  assert.match(markup, /example\.org\/path/);
  assert.match(markup, /Next walkthrough/);
  assert.doesNotMatch(markup, MISLEADING_STATUS);
});
