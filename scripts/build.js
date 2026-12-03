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
//     %PUBLIC_URL% and injects the hashed <script> and <stylesheet> tags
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
function getPublicUrl() {
  const { homepage } = require(path.join(root, 'package.json'));
  if (!homepage) {
    return '';
  }
  const pathname = new URL(homepage).pathname;
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : '';
}

const publicUrl = getPublicUrl();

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

  // Metafile paths are relative to the working directory (the package
  // root when run through npm scripts).
  const outputs = Object.keys(result.metafile.outputs).map((file) =>
    path.resolve(process.cwd(), file)
  );
  const jsPath = outputs.find(
    (file) => file.endsWith('.js') && !file.endsWith('.js.map')
  );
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

  let html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
  html = html.replace(/%PUBLIC_URL%/g, publicUrl);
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
  fs.writeFileSync(path.join(outdir, 'index.html'), html);

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`Done in ${elapsed}s. Output written to ${path.relative(root, outdir)}/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
