const fs = require('fs');
const file = 'apps/web/src/app/workforce/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Table Headers
content = content.replace(/className="bg-white\/\[0\.02\]"/g, 'className="bg-slate-50 dark:bg-white/[0.02]"');
content = content.replace(/className="border-white\/5 hover:bg-transparent"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-transparent"');
content = content.replace(/className="text-white"/g, 'className="text-slate-900 dark:text-white"');
content = content.replace(/className="text-right text-white"/g, 'className="text-right text-slate-900 dark:text-white"');

// Table Body
content = content.replace(/className="border-white\/5 table-row-hover"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"');
content = content.replace(/<div className="text-white font-medium">\{worker\.name\}<\/div>/g, '<div className="text-slate-900 dark:text-white font-medium">{worker.name}</div>');
content = content.replace(/className="table-wrapper glass border-white\/5 overflow-hidden"/g, 'className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass overflow-hidden"');

// Cards View
content = content.replace(/className="glass border-white\/5 hover:border-primary\/50 transition-all group overflow-hidden"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group overflow-hidden"');
content = content.replace(/<CardTitle className="text-lg font-bold text-white font-heading">\{worker\.name\}<\/CardTitle>/g, '<CardTitle className="text-lg font-bold text-slate-900 dark:text-white font-heading">{worker.name}</CardTitle>');
content = content.replace(/<span className="text-xs font-semibold text-white">\{worker\.availability\}<\/span>/g, '<span className="text-xs font-semibold text-slate-900 dark:text-white">{worker.availability}</span>');
content = content.replace(/border-t border-white\/5/g, 'border-t border-slate-200 dark:border-white/5');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed Workforce page grid and cards.');
