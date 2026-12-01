const fs = require('fs');

// Read current render.js
let renderJs = fs.readFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', 'utf8');

// The correct escapeHtml function with PROPER HTML ENTITIES in the source code
// These are the literal characters that should be in the output file:
// &  = 5 chars: & a m p ;
// <   = 4 chars: & l t ;
// >   = 4 chars: & g t ;
// " = 6 chars: & q u o t ;
// &#039; = 6 chars: & # 0 3 9 ;
const correctEscapeHtml = `export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', """)
    .replaceAll("'", "&#039;");
}`;

// Match the broken function
const regex = /export function escapeHtml\(value = ""\) \{[\s\S]*?^\}/m;
const match = renderJs.match(regex);
if (match) {
  console.log('=== Matched ===');
  console.log(match[0]);
  console.log('=== End match ===');
  renderJs = renderJs.replace(regex, correctEscapeHtml);
  fs.writeFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', renderJs, 'utf8');
  console.log('File fixed successfully');
} else {
  console.log('No match found!');
}