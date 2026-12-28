// Kokoaa yhden tiedoston, jonka voi avata suoraan selaimessa: node build.js
const fs = require('fs'), path = require('path'), src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const inline = f => { const s = src(f); if (/<\/script/i.test(s)) throw new Error(f + ' contains a closing script tag'); return `<script>\n${s}</script>`; };
const swap = (h, a, b) => { if (h.split(a).length !== 2) throw new Error('Expected exactly one: ' + a); return h.replace(a, () => b); };
let html = src('index.html');
html = swap(html, '<script src="engine.js"></script><script src="trainer.js"></script>', ['feedback.js', 'local.js', 'engine.js', 'trainer.js'].map(inline).join('\n'));
html = swap(html, '</head>', '<style>label:has(#pace),div:has(>#coach){display:none}</style></head>'); // Clauden palaute toimii vain Claudessa
fs.writeFileSync(path.join(__dirname, 'b-riff.html'), html); console.log('b-riff.html', html.length);
