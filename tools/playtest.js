// § Playtest packer: `npm run playtest` writes dist/playtest.html, the whole
// game in ONE self-contained HTML file (style inlined, every module inlined)
// that runs with no other files and no network, under a CSP that allows only
// inline scripts. Not part of the game (the game itself has no build step).
// No dependencies.
//
// Each module becomes a function in one inline `<script type="module">`,
// run in dependency order, that returns its exports into a registry. It
// handles only the forms the code uses: `import { a, b as c } from './x.js'`
// (one or several lines), `import * as X from 'three'`, `export const` /
// `export function` / `export async function`, and Three's single trailing
// `export{a as B,...}`. Anything else stops it with the file and line.
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist', 'playtest.html');
const THREE_FILE = 'vendor/three.module.min.js';
const SEARCH = 'A turn-based tactical RPG on small 3D isometric grids: a chapter of three battles with scenes between. Three heroes face bandits; move, attack and heal across hills, water and stone, using height and facing for bonus damage. Built in code with Three.js, plays with touch, mouse or keyboard.';

// § modules: read each file once, deps before the files that use them
const IMPORT = /^import\s*(\{[^}]*\}|\*\s*as\s+\w+)\s*from\s*'([^']+)';?[ \t]*$/gm;
const order = [];
const seen = new Set();

function resolve(from, spec) {
  if (spec === 'three') return THREE_FILE;
  if (!spec.startsWith('.')) throw new Error(`${from}: can't pack import of '${spec}'`);
  return posix.normalize(posix.join(posix.dirname(from), spec));
}

function visit(file, path = []) {
  if (path.includes(file)) throw new Error(`circular import: ${[...path, file].join(' → ')}`);
  if (seen.has(file)) return;
  seen.add(file);
  const text = readFileSync(join(ROOT, file), 'utf8');
  const imports = file === THREE_FILE ? [] : [...text.matchAll(IMPORT)].map(([line, what, spec]) => ({
    line, what, dep: resolve(file, spec),
  }));
  for (const { dep } of imports) visit(dep, [...path, file]);
  order.push({ file, text, imports });
}

// § wrap: one module as `__m['src/x.js'] = (() => { …; return { … }; })();`
const exportsOf = {};

function wrapThree(text) {
  const tail = /export\s*\{([^}]*)\}\s*;?\s*$/;
  const m = text.match(tail);
  if (!m) throw new Error(`${THREE_FILE}: no trailing export list`);
  const fields = m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [local, , name = local] = s.split(/\s+/);
    return `${name}: ${local}`;
  });
  exportsOf[THREE_FILE] = fields.map((f) => f.split(':')[0]);
  return { body: text.replace(tail, ''), ret: `Object.freeze({ ${fields.join(', ')} })` };
}

function wrap({ file, text, imports }) {
  let body, ret;
  if (file === THREE_FILE) {
    ({ body, ret } = wrapThree(text));
  } else {
    body = text;
    for (const { line, what, dep } of imports) {
      if (what.startsWith('*')) {
        body = body.replace(line, `const ${what.split(/\s+/).pop()} = __m['${dep}'];`);
        continue;
      }
      const names = what.slice(1, -1).split(',').map((n) => n.trim()).filter(Boolean);
      for (const n of names) {
        const src = n.split(/\s+/)[0];
        if (!exportsOf[dep].includes(src)) throw new Error(`${file}: imports ${src}, which the packer found no export of in ${dep}`);
      }
      body = body.replace(line, `const { ${names.map((n) => n.replace(/^(\w+)\s+as\s+(\w+)$/, '$1: $2')).join(', ')} } = __m['${dep}'];`);
    }
    const exported = [];
    body = body.replace(/^export\s+((?:async\s+)?function\*?|const|let|class)\s+(\w+)/gm, (_, kind, name) => {
      exported.push(name);
      return `${kind} ${name}`;
    });
    const left = body.match(/^\s*(import|export)\b.*$/m);
    if (left) throw new Error(`${file}: can't pack this line: ${left[0].trim()}`);
    exportsOf[file] = exported;
    ret = `{ ${exported.join(', ')} }`;
  }
  return `__m['${file}'] = (() => {\n${body}\nreturn ${ret};\n})();`;
}

// § page: index.html with style.css and the packed script inlined
function safe(code) {
  // Nothing inside an inline script may end it early or open an HTML comment.
  return code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

export function pack() {
  order.length = 0; seen.clear();
  visit('src/main.js');
  const script = `<script type="module">\nconst __m = {};\n${safe(order.map(wrap).join('\n'))}\n</script>`;
  const css = readFileSync(join(ROOT, 'style.css'), 'utf8');
  let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const swaps = [
    [/<\/title>/, `</title>\n  <meta name="claude:search" content="${SEARCH}">`],
    [/[ \t]*<link rel="stylesheet" href="style.css">/, () => `  <style>\n${css}\n  </style>`],
    [/[ \t]*<script type="importmap">[\s\S]*?<\/script>\n?/, ''],
    [/<script type="module" src="src\/main.js"><\/script>/, () => script],
  ];
  for (const [re, to] of swaps) {
    if (!re.test(html)) throw new Error(`index.html: expected ${re}`);
    html = html.replace(re, to);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, html);
  return { out: OUT, modules: order.length, bytes: statSync(OUT).size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { out, modules, bytes } = pack();
  console.log(`playtest: ${out} (${modules} modules, ${(bytes / 1024).toFixed(0)} KB)`);
}
