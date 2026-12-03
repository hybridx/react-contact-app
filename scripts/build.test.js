// Tests for scripts/build.js — run with `npm run test:build`.
//
// The unit tests cover getPublicUrl, the homepage → PUBLIC_URL derivation
// CRA uses. The smoke test runs the real build (node scripts/build.js)
// and asserts the generated build/index.html contains the hashed script
// and stylesheet tags, that the public/ assets were copied, and that
// every src/href reference in it resolves to an emitted file.

const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const { getPublicUrl } = require('./build');

const root = path.resolve(__dirname, '..');
const outdir = path.join(root, 'build');

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`not ok - ${name}`);
    console.error(`    ${error && error.message}`);
  }
}

// --- getPublicUrl -------------------------------------------------------

test('getPublicUrl: missing or empty homepage means root deployment', () => {
  assert.strictEqual(getPublicUrl(''), '');
  assert.strictEqual(getPublicUrl(undefined), '');
});

test('getPublicUrl: a lone slash means root deployment', () => {
  assert.strictEqual(getPublicUrl('/'), '');
});

test('getPublicUrl: root-relative homepage keeps its path', () => {
  assert.strictEqual(getPublicUrl('/repo'), '/repo');
});

test('getPublicUrl: root-relative homepage drops trailing slashes', () => {
  assert.strictEqual(getPublicUrl('/repo/'), '/repo');
  assert.strictEqual(getPublicUrl('/repo///'), '/repo');
});

test('getPublicUrl: "." means a relative deployment', () => {
  assert.strictEqual(getPublicUrl('.'), '.');
});

test('getPublicUrl: absolute URL at the site root means root deployment', () => {
  assert.strictEqual(getPublicUrl('https://example.com/'), '');
  assert.strictEqual(getPublicUrl('https://example.com'), '');
});

test('getPublicUrl: absolute URL keeps its pathname', () => {
  assert.strictEqual(
    getPublicUrl('https://example.com/react-contact-app/'),
    '/react-contact-app'
  );
  assert.strictEqual(
    getPublicUrl('https://example.com/react-contact-app'),
    '/react-contact-app'
  );
});

test('getPublicUrl: absolute URL with credentials still uses the pathname', () => {
  assert.strictEqual(getPublicUrl('https://user:pass@example.com/app/'), '/app');
});

test('getPublicUrl: an invalid homepage value throws', () => {
  assert.throws(() => getPublicUrl('not a url'), /Invalid "homepage" value/);
});

// --- build smoke test ---------------------------------------------------

test('build: runs cleanly and emits a valid index.html', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, 'build.js')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.strictEqual(
    result.status,
    0,
    `build failed:\n${result.stderr}${result.stdout}`
  );

  const htmlPath = path.join(outdir, 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'build/index.html was not generated');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // The hashed bundle and stylesheet tags were actually injected (the
  // file names are derived from the entry name, e.g. index-[hash]).
  assert.ok(
    /<script src="[^"]*static\/js\/[^"/:]+-[^"/:]+\.js" defer><\/script>/.test(
      html
    ),
    'index.html does not contain the hashed bundle <script> tag'
  );
  assert.ok(
    /<link rel="stylesheet" href="[^"]*static\/css\/[^"/:]+-[^"/:]+\.css" \/>/.test(
      html
    ),
    'index.html does not contain the hashed stylesheet <link> tag'
  );
  assert.ok(!html.includes('%PUBLIC_URL%'), 'unresolved %PUBLIC_URL% remains');

  // Everything from public/ except index.html was copied to build/.
  for (const entry of fs.readdirSync(path.join(root, 'public'))) {
    if (entry === 'index.html') {
      continue;
    }
    assert.ok(
      fs.existsSync(path.join(outdir, entry)),
      `public/${entry} was not copied to build/`
    );
  }

  // Every src/href reference in the generated index.html resolves to an
  // emitted file (mirrors the script's own validation, independently).
  const publicUrl = getPublicUrl(
    require(path.join(root, 'package.json')).homepage
  );
  const externalRef = /^(?:[a-z]+:)?\/\//i;
  const attrPattern = /(?:^|\s)(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)')/g;
  for (const match of html.matchAll(attrPattern)) {
    const ref = match[1] !== undefined ? match[1] : match[2];
    if (externalRef.test(ref) || ref.startsWith('data:')) {
      continue;
    }
    let file = ref.split('#')[0].split('?')[0];
    if (publicUrl && file.startsWith(`${publicUrl}/`)) {
      file = file.slice(publicUrl.length + 1);
    }
    const resolved = path.join(outdir, file.replace(/^\.?\//, ''));
    assert.ok(
      fs.existsSync(resolved),
      `index.html references "${ref}", which was not emitted to build/`
    );
  }
});

if (failures > 0) {
  console.error(`\n${failures} build test(s) failed`);
  process.exit(1);
}
console.log('\nAll build tests passed');
