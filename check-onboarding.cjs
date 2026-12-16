const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('/* ==================== 新手引导');
const endMarker = html.indexOf('<!-- ===== 新手引导 · 5 分钟基础培训（end）', start);
if (start < 0 || endMarker < 0) { console.error('markers not found', { start, endMarker }); process.exit(2); }
const scriptClose = html.lastIndexOf('</script>', endMarker);
const code = html.slice(start, scriptClose);
try { new Function(code); console.log('JS syntax OK, length', code.length, 'lineEnding CRLF?', code.includes('\r\n')); }
catch (e) { console.error('JS SYNTAX ERROR:', e.message); process.exit(1); }
const styleStart = html.indexOf('<style id="dbOnboardingStyle">');
const styleEnd = html.indexOf('</style>', styleStart);
const css = html.slice(styleStart, styleEnd);
let depth = 0;
for (const ch of css) { if (ch === '{') depth++; if (ch === '}') depth--; }
console.log('CSS brace depth:', depth, 'css-length:', css.length);
console.log('insert-before-tail markers:', JSON.stringify(html.slice(endMarker, endMarker + 120)));
console.log('tail:', JSON.stringify(html.slice(-40)));
