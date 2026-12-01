const fs = require('fs');

// Read current render.js
let renderJs = fs.readFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', 'utf8');

// The correct escapeHtml function with PROPER HTML ENTITIES
// In JS source code, write "&" to get literal & in the file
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