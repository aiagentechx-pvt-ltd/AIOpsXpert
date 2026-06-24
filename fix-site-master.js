const fs = require('fs');
const file = 'apps/web/src/app/sites/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Form Modal (Card)
content = content.replace(/className="glass border-white\/10 mb-6"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none dark:glass mb-6"');

// Inputs & Select inside the form
content = content.replace(/border-white\/10 bg-white\/5/g, 'border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 text-slate-900 dark:text-white');

// Table Wrapper
content = content.replace(/className="table-wrapper glass border-white\/5 overflow-hidden"/g, 'className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass overflow-hidden"');

// Table Header
content = content.replace(/className="bg-white\/\[0\.02\]"/g, 'className="bg-slate-50 dark:bg-white/[0.02]"');
content = content.replace(/className="border-white\/5 hover:bg-transparent"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-transparent"');
content = content.replace(/className="text-white"/g, 'className="text-slate-900 dark:text-white"');
content = content.replace(/className="text-right text-white"/g, 'className="text-right text-slate-900 dark:text-white"');

// Table Rows
content = content.replace(/className="border-white\/5 table-row-hover"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"');
content = content.replace(/bg-white\/5 flex items-center justify-center border border-white\/10/g, 'bg-slate-50 dark:bg-white/5 flex items-center justify-center border border-slate-200 dark:border-white/10');
content = content.replace(/<span className="text-white font-medium">/g, '<span className="text-slate-900 dark:text-white font-medium">');
content = content.replace(/<div className="text-white">\{site\.contactName/g, '<div className="text-slate-900 dark:text-white">{site.contactName');
content = content.replace(/border-white\/10 text-muted-foreground/g, 'border-slate-300 dark:border-white/10 text-slate-600 dark:text-muted-foreground');

// Card Grid View
content = content.replace(/className="glass border-white\/5 hover:border-primary\/50 transition-all group overflow-hidden"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group overflow-hidden"');
content = content.replace(/border border-white\/10 flex items-center justify-center shadow-lg/g, 'border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-lg');
content = content.replace(/className="text-xl font-bold text-white font-heading"/g, 'className="text-xl font-bold text-slate-900 dark:text-white font-heading"');
content = content.replace(/<span className="text-white font-medium">\{site\.contactName/g, '<span className="text-slate-900 dark:text-white font-medium">{site.contactName');
content = content.replace(/border-t border-white\/5/g, 'border-t border-slate-200 dark:border-white/5');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed inputs and layout for Site Master page.');
