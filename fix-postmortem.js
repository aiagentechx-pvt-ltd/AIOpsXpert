const fs = require('fs');
const file = 'apps/web/src/components/assets/PostmortemModal.tsx';
let content = fs.readFileSync(file, 'utf8');

// Container
content = content.replace(/bg-\[#0f172a\] border-l border-white\/10/g, 'bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-white/10');
content = content.replace(/p-6 border-b border-white\/10/g, 'p-6 border-b border-slate-200 dark:border-white/10');
content = content.replace(/p-6 border-t border-white\/10/g, 'p-6 border-t border-slate-200 dark:border-white/10');

// Text
content = content.replace(/text-xl font-bold text-white/g, 'text-xl font-bold text-slate-900 dark:text-white');
content = content.replace(/className="text-white font-semibold"/g, 'className="text-slate-900 dark:text-white font-semibold"');

// Decision Type Buttons
content = content.replace(/'border-indigo-500\/60 bg-indigo-500\/10 text-white'/g, "'border-indigo-500/60 bg-indigo-500/10 text-indigo-700 dark:text-white'");
content = content.replace(/'border-white\/10 bg-white\/\[0\.02\] text-muted-foreground hover:border-white\/20'/g, "'border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] text-slate-500 dark:text-muted-foreground hover:border-slate-400 dark:hover:border-white/20 hover:bg-slate-100 dark:hover:bg-white/[0.04]'");

// Inputs / Textareas
const oldInputClass = 'className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-sm text-white placeholder:text-muted-foreground resize-none focus:outline-none focus:border-indigo-500/50"';
const newInputClass = 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"';
content = content.split(oldInputClass).join(newInputClass);

const oldInputTextClass = 'className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:border-indigo-500/50"';
const newInputTextClass = 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"';
content = content.split(oldInputTextClass).join(newInputTextClass);

// Decommission Toggle Box
content = content.replace(/bg-rose-500\/5 border border-rose-500\/20/g, 'bg-rose-50 dark:bg-rose-500/5 border border-rose-200 dark:border-rose-500/20');

// Footer Button
content = content.replace(/className="flex-1 glass border-white\/10 text-white"/g, 'className="flex-1 bg-white dark:bg-card border-slate-300 dark:border-white/10 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 shadow-sm dark:shadow-none"');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed light mode bugs in PostmortemModal.tsx.');
