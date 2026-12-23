// Stamp a version on CSS and JS links so browsers fetch fresh files after a change.
// Usage: node tools/stamp.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const jsIn = (dir) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => dir + '/' + f);
const files = ['index.html', ...jsIn('js'), ...jsIn('js/mission')];
const hash = crypto.createHash('sha1');
for (const f of ['index.html', 'css/styles.css', ...files.filter((f) => f !== 'index.html'), 'js/data/iacp.js', 'js/data/campaign-maps.js', 'js/data/skirmish-maps.js', 'js/data/rules.js', 'js/data/resources.js', 'js/data/editor.js']) {
  hash.update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\?v=[\w]+/g, ''));
}
const v = hash.digest('hex').slice(0, 10);
for (const f of files) {
  const p = path.join(root, f);
  const src = fs.readFileSync(p, 'utf8');
  const out = src.replace(/(\.(?:js|css))\?v=[\w]+/g, `$1?v=${v}`);
  if (out !== src) fs.writeFileSync(p, out);
}
console.log('Stamped version', v);
