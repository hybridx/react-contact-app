// Production build: bundles src/index.js with esbuild instead of the
// CRA (react-scripts/webpack) pipeline. Local dev (`npm start`) and
// tests (`npm test`) keep using react-scripts; this script only
// replaces the production build.
//
// It mirrors what `react-scripts build` produced:
//   - bundles and minifies src/index.js (with sourcemaps) into
//     build/static/js/main-[hash].js
//   - emits the imported CSS into build/static/css/main-[hash].css
//     and media assets into build/static/media/
//   - copies the contents of public/ into build/
//   - generates build/index.html from public/index.html: it substitutes
//     %PUBLIC_URL% and injects the hashed <script> and
//     <link rel="stylesheet"> tags
//
// The public path (where the app is deployed) is derived from the
// `homepage` field in package.json, exactly like CRA derives PUBLIC_URL,
// so the GitHub Pages subpath deployment keeps working.

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const outdir = path.join(root, 'build');

// CRA derives PUBLIC_URL from `homepage`: the pathname of the homepage
// URL without a trailing slash, or '' when the app is served from root.
// CRA also accepts a root-relative homepage ("/repo") and "." for a
// relative deployment, so those forms are handled instead of crashing
// in `new URL()`.
function getPublicUrl(homepage) {
  if (!homepage) {
    return '';
  }
  if (homepage.startsWith('/')) {
    return homepage.length > 1 ? homepage.replace(/\/+$/, '') : '';
  }
  if (homepage === '.') {
    return '.';
  }
  let pathname;
  try {
    pathname = new URL(homepage).pathname;
  } catch (error) {
    throw new Error(
      `Invalid "homepage" value in package.json: ${JSON.stringify(homepage)}` +
        ' (expected an absolute URL, a root-relative path, or ".")'
    );
  }
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : '';
}

const publicUrl = getPublicUrl(require(path.join(root, 'package.json')).homepage);

// esbuild replaces these identifiers at build time. NODE_ENV selects
// React's production build, PUBLIC_URL is read by src/serviceWorker.js,
// and REACT_APP_* variables are inlined the way CRA does.
const defines = {
  'process.env.NODE_ENV': JSON.stringify('production'),
  'process.env.PUBLIC_URL': JSON.stringify(publicUrl),
};
for (const key of Object.keys(process.env)) {
  if (key.startsWith('REACT_APP_')) {
    defines[`process.env.${key}`] = JSON.stringify(process.env[key]);
  }
}

// Remove the previous build output, like `react-scripts build` does.
function clean(dir) {
  if (fs.rmSync) {
    fs.rmSync(dir, { recursive: true, force: true });
  } else if (fs.existsSync(dir)) {
    // Node < 14.14 compatibility.
    fs.rmdirSync(dir, { recursive: true });
  }
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

async function main() {
  const startedAt = Date.now();
  clean(outdir);

  const result = await esbuild.build({
    entryPoints: [path.join(root, 'src/index.js')],
    // Resolve paths (including the metafile output keys below) against
    // the package root instead of process.cwd(), so the script also
    // works when invoked as `node scripts/build.js` from another
    // directory, not only through npm scripts.
    absWorkingDir: root,
    bundle: true,
    minify: true,
    sourcemap: true,
    outdir,
    entryNames: 'static/js/[name]-[hash]',
    assetNames: 'static/media/[name]-[hash]',
    // The app's JSX lives in plain .js files (src/index.js, src/App.js),
    // which esbuild does not parse as JSX by default.
    loader: { '.js': 'jsx' },
    define: defines,
    // Matches the intent of the browserslist production config
    // (">0.2%, not dead, not op_mini all"): ES2015 output runs on every
    // browser that query resolves to.
    target: ['es2015'],
    metafile: true,
    logLevel: 'info',
  });

  // Metafile paths are relative to the working directory; with
  // absWorkingDir set to the package root above, resolving them against
  // root is always correct regardless of how the script was invoked.
  const outputs = Object.keys(result.metafile.outputs).map((file) =>
    path.resolve(root, file)
  );
  // Select the entry bundle via the metafile's entryPoint field instead
  // of an extension heuristic: assets imported through the file/url
  // loader are also emitted as .js files under static/media/ and could
  // otherwise be mistaken for the bundle depending on output key order.
  let jsPath;
  for (const [file, meta] of Object.entries(result.metafile.outputs)) {
    if (meta.entryPoint) {
      jsPath = path.resolve(root, file);
      break;
    }
  }
  if (!jsPath) {
    throw new Error('esbuild produced no JavaScript output');
  }

  // esbuild emits the entry's CSS next to the JS output; move it to
  // static/css/ to mirror the CRA build layout. The stylesheet contains
  // no url() references, so moving it cannot break relative asset paths.
  let cssPath = outputs.find(
    (file) => file.endsWith('.css') && !file.endsWith('.css.map')
  );
  if (cssPath) {
    const movedCss = path.join(outdir, 'static/css', path.basename(cssPath));
    fs.mkdirSync(path.dirname(movedCss), { recursive: true });
    fs.renameSync(cssPath, movedCss);
    const cssMap = `${cssPath}.map`;
    if (fs.existsSync(cssMap)) {
      fs.renameSync(cssMap, `${movedCss}.map`);
    }
    cssPath = movedCss;
  }

  // Copy the public/ assets (favicon, logos, manifest, robots.txt);
  // index.html is generated below instead of copied verbatim.
  for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
    if (entry.name === 'index.html') {
      continue;
    }
    const from = path.join(publicDir, entry.name);
    const to = path.join(outdir, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }

  // Generate build/index.html from the CRA template: substitute
  // %PUBLIC_URL% and inject the hashed bundle and stylesheet tags.
  const toHref = (file) =>
    `${publicUrl}/${path.relative(outdir, file).split(path.sep).join('/')}`;

  const rawHtml = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
  // Validate the raw template before substitution: %PUBLIC_URL% is
  // replaced globally below, so checking the substituted output for it
  // could never fire. Any other %...% placeholder in the template is a
  // typo or an unsupported CRA feature and must fail the build instead
  // of shipping unresolved.
  for (const match of rawHtml.matchAll(/%([A-Z][A-Z0-9_]*)%/g)) {
    if (match[1] !== 'PUBLIC_URL') {
      throw new Error(
        `public/index.html contains unknown placeholder ${match[0]}`
      );
    }
  }
  let html = rawHtml.replace(/%PUBLIC_URL%/g, publicUrl);
  if (cssPath) {
    html = html.replace(
      '</head>',
      `    <link rel="stylesheet" href="${toHref(cssPath)}" />\n  </head>`
    );
  }
  html = html.replace(
    '</body>',
    `    <script src="${toHref(jsPath)}" defer></script>\n  </body>`
  );
  // The replaces above are silent no-ops when the closing tags are
  // missing, uppercase, or written as "</body >"; fail loudly instead
  // of emitting an index.html without the bundle and shipping a blank
  // page with exit code 0.
  if (!html.includes(`src="${toHref(jsPath)}"`)) {
    throw new Error(
      'Failed to inject the bundle <script> tag into index.html '
        + '(no </body> closing tag in public/index.html?)'
    );
  }
  if (cssPath && !html.includes(`href="${toHref(cssPath)}"`)) {
    throw new Error(
      'Failed to inject the stylesheet <link> tag into index.html '
        + '(no </head> closing tag in public/index.html?)'
    );
  }
  fs.writeFileSync(path.join(outdir, 'index.html'), html);

  // Validate the output before declaring success: the deploy workflow's
  // only gate is that this script exits 0, so a build that emits a
  // broken index.html (a script/stylesheet/copy-asset reference that
  // does not resolve to an emitted file) must fail here instead of
  // deploying to GitHub Pages.
  const externalRef = /^(?:[a-z]+:)?\/\//i;
  const assetPath = (ref) => {
    let file = ref.split('#')[0].split('?')[0];
    if (publicUrl && file.startsWith(`${publicUrl}/`)) {
      file = file.slice(publicUrl.length + 1);
    }
    return path.join(outdir, file.replace(/^\.?\//, ''));
  };
  const refs = [];
  // Require whitespace (or line start) before the attribute name so the
  // pattern does not false-match the src/href tail of hyphenated
  // attributes like data-src, and accept single-quoted values too.
  const attrPattern = /(?:^|\s)(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)')/g;
  for (const match of html.matchAll(attrPattern)) {
    refs.push(match[1] !== undefined ? match[1] : match[2]);
  }
  for (const ref of refs) {
    if (externalRef.test(ref) || ref.startsWith('data:')) {
      continue;
    }
    if (!fs.existsSync(assetPath(ref))) {
      throw new Error(
        `Generated index.html references "${ref}", which was not emitted to the build output`
      );
    }
  }

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`Done in ${elapsed}s. Output written to ${path.relative(root, outdir)}/`);
}

// Exported for scripts/build.test.js; requiring this module has no
// side effects beyond reading package.json.
module.exports = { getPublicUrl };

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
