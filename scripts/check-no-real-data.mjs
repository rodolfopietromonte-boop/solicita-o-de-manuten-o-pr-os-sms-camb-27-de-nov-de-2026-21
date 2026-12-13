// Falha se dados reais/documentos voltarem ao repositório.
import fs from 'node:fs';
import path from 'node:path';
const bannedDirs = ['data', '.aistudio', 'public/assets/aistudio'];
const bannedExt = ['.pdf', '.csv', '.xlsx', '.sqlite', '.db'];
const problems = [];
for (const dir of bannedDirs) if (fs.existsSync(dir)) problems.push(`pasta proibida presente: ${dir}/`);
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (bannedExt.includes(path.extname(entry.name).toLowerCase())) problems.push(`arquivo proibido: ${full}`);
  }
}
walk('.');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('OK: nenhum dado real/documento no repositório.');
