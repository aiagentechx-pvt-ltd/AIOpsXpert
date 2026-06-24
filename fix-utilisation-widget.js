const fs = require('fs');
const file = 'apps/web/src/components/workforce/UtilisationWidget.tsx';
let content = fs.readFileSync(file, 'utf8');

// Card
content = content.replace(/className="glass border-white\/5"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass"');
content = content.replace(/border-b border-white\/5/g, 'border-b border-slate-200 dark:border-white/5');

// Text colors
content = content.replace(/className="text-lg font-bold text-white font-heading"/g, 'className="text-lg font-bold text-slate-900 dark:text-white font-heading"');
content = content.replace(/className="text-2xl font-bold text-white"/g, 'className="text-2xl font-bold text-slate-900 dark:text-white"');
content = content.replace(/className="text-lg font-bold text-white leading-none"/g, 'className="text-lg font-bold text-slate-900 dark:text-white leading-none"');

// Backgrounds
content = content.replace(/bg-white\/10 rounded-full/g, 'bg-slate-100 dark:bg-white/10 rounded-full');
content = content.replace(/bg-white\/\[0\.03\] rounded-lg p-3 border border-white\/5/g, 'bg-slate-50 dark:bg-white/[0.03] rounded-lg p-3 border border-slate-200 dark:border-white/5');
content = content.replace(/bg-white\/5 rounded-lg/g, 'bg-slate-100 dark:bg-white/5 rounded-lg');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed light mode for UtilisationWidget.');
