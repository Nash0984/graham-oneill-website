// Tests for scripts/sync-gitbook.mjs. Run with: node --test scripts/
// No network and no GitBook token: fetch is replaced by a mock where needed.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_PATHS,
  changesFrom,
  createChangeRequest,
  flattenPages,
  hashDocs,
  pathId,
  resolvePageIds,
  richText,
  sameHash,
  toGitBookMarkdown,
} from './sync-gitbook.mjs';

const IDS = {
  'README.md': 'PAGE_README',
  'getting-started.md': 'PAGE_GETTING',
  'deployment.md': 'PAGE_DEPLOY',
  'api.md': 'PAGE_API',
  'demos.md': 'PAGE_DEMOS',
  'code-quality.md': 'PAGE_QUALITY',
};

describe('toGitBookMarkdown', () => {
  test('drops the leading title heading', () => {
    const out = toGitBookMarkdown('# Getting started\n\nBody text.\n', IDS);
    assert.equal(out, 'Body text.\n');
  });

  test('rewrites a bare page link to /pages/<id>', () => {
    const out = toGitBookMarkdown('See [Deployment](deployment.md).', IDS);
    assert.equal(out, 'See [Deployment](/pages/PAGE_DEPLOY).');
  });

  test('handles a ./ prefix and keeps the fragment', () => {
    const out = toGitBookMarkdown('See [Config](./getting-started.md#configuration).', IDS);
    assert.equal(out, 'See [Config](/pages/PAGE_GETTING#configuration).');
  });

  test('leaves links to unknown files and external URLs unchanged', () => {
    const text = 'See [x](missing.md) and [y](https://example.com/a.md).';
    assert.equal(toGitBookMarkdown(text, IDS), text);
  });
});

describe('hashing and ids', () => {
  test('hashDocs changes when a page changes', () => {
    const a = hashDocs([{ file: 'api.md', text: 'one' }]);
    const b = hashDocs([{ file: 'api.md', text: 'two' }]);
    assert.notEqual(a, b);
    assert.equal(a, hashDocs([{ file: 'api.md', text: 'one' }]));
  });

  test('sameHash treats a missing value as different', () => {
    assert.equal(sameHash('abc', null), false);
    assert.equal(sameHash('abc', 'abc'), true);
    assert.equal(sameHash('abc', 'abd'), false);
  });

  test('pathId accepts GitBook-style ids and rejects path tricks', () => {
    assert.equal(pathId('4BJezzJXLxkuNiy1WcK9'), '4BJezzJXLxkuNiy1WcK9');
    assert.throws(() => pathId('../orgs'));
    assert.throws(() => pathId('a/b'));
    assert.throws(() => pathId('a?x=1'));
  });
});

describe('changesFrom', () => {
  test('builds one update_page change per doc', () => {
    const changes = changesFrom([{ file: 'deployment.md', text: '# Deployment\n\nText.\n' }], IDS);
    assert.deepEqual(changes, [
      { operation: 'update_page', page: 'PAGE_DEPLOY', document: { markdown: 'Text.\n' } },
    ]);
  });
});

describe('flattenPages', () => {
  test('returns nested pages too', () => {
    const tree = [{ id: 'a', path: 'a', pages: [{ id: 'b', path: 'a/b', pages: [] }] }];
    assert.deepEqual(flattenPages(tree).map((p) => p.id), ['a', 'b']);
  });
});

describe('resolvePageIds with a mocked GitBook', () => {
  const realFetch = globalThis.fetch;
  const realToken = process.env.GITBOOK_TOKEN;
  afterEach(() => {
    globalThis.fetch = realFetch;
    if (realToken === undefined) delete process.env.GITBOOK_TOKEN;
    else process.env.GITBOOK_TOKEN = realToken;
  });

  test('maps each repo file to the id of its page path', async () => {
    process.env.GITBOOK_TOKEN = 'test-token';
    const pages = Object.entries(PAGE_PATHS).map(([file, path], i) => ({ id: `ID${i}`, path, pages: [] }));
    globalThis.fetch = async (url, opts) => {
      assert.equal(opts.headers.Authorization, 'Bearer test-token');
      const body = url.endsWith('/revisions/REV1') ? { pages } : { revision: 'REV1' };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const ids = await resolvePageIds();
    assert.deepEqual(Object.keys(ids).sort(), Object.keys(PAGE_PATHS).sort());
    assert.equal(ids['README.md'], 'ID0');
  });

  test('throws when GitBook returns an error status', async () => {
    process.env.GITBOOK_TOKEN = 'test-token';
    globalThis.fetch = async () => new Response('nope', { status: 403 });
    await assert.rejects(resolvePageIds(), /get space failed: HTTP 403/);
  });
});

describe('richText', () => {
  test('wraps plain text in the rich-text document shape', () => {
    const doc = richText('Hello');
    assert.equal(doc.object, 'document');
    assert.equal(doc.nodes[0].type, 'paragraph');
    assert.equal(doc.nodes[0].nodes[0].leaves[0].text, 'Hello');
  });
});

describe('createChangeRequest payload', () => {
  const realFetch = globalThis.fetch;
  const realToken = process.env.GITBOOK_TOKEN;
  afterEach(() => {
    globalThis.fetch = realFetch;
    if (realToken === undefined) delete process.env.GITBOOK_TOKEN;
    else process.env.GITBOOK_TOKEN = realToken;
  });

  test('sends the description as a rich-text document in the JSON body', async () => {
    process.env.GITBOOK_TOKEN = 'test-token';
    let sent;
    globalThis.fetch = async (url, opts) => {
      sent = JSON.parse(opts.body);
      return new Response(JSON.stringify({ id: 'CR1', number: 9 }), { status: 200 });
    };
    const cr = await createChangeRequest('Subject', 'Body text');
    assert.equal(cr.id, 'CR1');
    assert.equal(sent.subject, 'Subject');
    assert.equal(sent.description.object, 'document');
    assert.equal(sent.description.nodes[0].nodes[0].leaves[0].text, 'Body text');
  });
});
