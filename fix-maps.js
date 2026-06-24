const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk('apps/web/src');
let changedCount = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  content = content.replace(/(?<!\w)(?!Array|Object|Math|String|Promise)([a-zA-Z0-9_]+(?:(?:\.|\?\.)[a-zA-Z0-9_]+)*)(?:\?\.)?\.(map|filter)\(/g, (match, p1, p2) => {
    if (p1.includes('Array.isArray')) return match;
    if (/^[A-Z_0-9]+$/.test(p1)) return match; 
    
    // strip optional chaining from p1 for the condition
    const cleanP1 = p1.replace(/\?\./g, '.');
    return `(Array.isArray(${cleanP1}) ? ${cleanP1} : (${cleanP1}?.data && Array.isArray(${cleanP1}.data) ? ${cleanP1}.data : [])).${p2}(`;
  });

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    changedCount++;
  }
});

console.log('Updated ' + changedCount + ' files.');
