const fs = require('fs');

// Read current render.js
let renderJs = fs.readFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', 'utf8');

console.log('=== Current file (first 500 chars) ===');
console.log(renderJs.substring(0, 500));
console.log('=== End ===');

// The correct escapeHtml function with proper HTML entities
const correctEscapeHtml = `export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', """)
    .replaceAll("'", "&#039;");
}`;

// Try a more precise regex - match from export function escapeHtml to the closing };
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