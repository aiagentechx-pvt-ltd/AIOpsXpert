const fs = require('fs');
const path = require('path');
const { set } = require('lodash'); // Using lodash's set to unflatten

const localesDir = path.join(__dirname, 'apps/web/src/locales');

const files = fs.readdirSync(localesDir).filter(f => f.endsWith('.json'));

for (const file of files) {
  const filePath = path.join(localesDir, file);
  const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  
  const unflattened = Object.entries(content).reduce(
    (acc, [key, value]) => set(acc, key, value),
    {}
  );

  fs.writeFileSync(filePath, JSON.stringify(unflattened, null, 2), 'utf-8');
  console.log(`Converted ${file} to nested structure`);
}
