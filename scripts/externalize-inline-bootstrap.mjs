import fs from 'node:fs';
import path from 'node:path';

const buildDir = path.resolve('build');
if (!fs.existsSync(buildDir)) {
  console.error('build directory not found. Run build first.');
  process.exit(1);
}

function walkHtmlFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

const htmlFiles = walkHtmlFiles(buildDir);
let processed = 0;

for (const htmlPath of htmlFiles) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const match = html.match(/<script>\s*\{([\s\S]*?)\}\s*<\/script>/);
  if (!match) continue;

  const baseName = path.basename(htmlPath, '.html');
  const scriptName = `${baseName}.bootstrap.js`;
  const scriptPath = path.join(path.dirname(htmlPath), scriptName);
  const bootstrapContent = `\n{${match[1]}}\n`;

  fs.writeFileSync(scriptPath, bootstrapContent, 'utf8');
  const replacement = `<script src="./${scriptName}"></script>`;
  const updated = html.replace(match[0], replacement);
  fs.writeFileSync(htmlPath, updated, 'utf8');
  processed += 1;
}

console.log(`Externalized inline bootstrap scripts for ${processed} page(s).`);
