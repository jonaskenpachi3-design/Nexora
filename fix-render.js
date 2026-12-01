const fs = require('fs');

// Read current render.js
let renderJs = fs.readFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', 'utf8');

// The correct escapeHtml function
const correctEscapeHtml = `export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', """)
    .replaceAll("'", "&#039;");
}`;

// Replace the broken escapeHtml function
// Find the export function escapeHtml and replace it
const regex = /export function escapeHtml\(value = ""\) \{[\s\S]*?\n\}/;
renderJs = renderJs.replace(regex, correctEscapeHtml);

// Write back
fs.writeFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', renderJs, 'utf8');
console.log('File fixed successfully');