const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

walkDir('d:\\Personal\\my-start-up\\aiopsxpert\\apps\\web\\src', function(filePath) {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    if (content.includes('react-intl')) {
      console.log('Fixing:', filePath);
      // Replace import
      content = content.replace(/import\s*\{\s*useIntl\s*\}\s*from\s*['"]react-intl['"];?/g, "import { useTranslations } from 'next-intl';");
      // Replace hook
      content = content.replace(/const\s+intl\s*=\s*useIntl\(\);?/g, "const t = useTranslations();");
      // Replace formatMessage with fallback regex (handling both inline object and simple string id)
      // Since next-intl doesn't support the {id: '...', defaultMessage: '...'} object notation out of the box in the same way, we extract just the id string.
      content = content.replace(/intl\.formatMessage\(\{\s*id:\s*(['"`][^'"`]+['"`]).*?\}\)/g, "t($1)");
      
      fs.writeFileSync(filePath, content, 'utf8');
    }
  }
});
console.log('Done fixing react-intl!');
