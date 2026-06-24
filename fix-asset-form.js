const fs = require('fs');
const file = 'apps/web/src/app/assets/new/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Title & Buttons
content = content.replace('text-3xl font-bold text-white', 'text-3xl font-bold text-slate-900 dark:text-white');
content = content.replace('<Button variant="outline" onClick={() => router.back()}>Cancel</Button>', '<Button variant="outline" onClick={() => router.back()} className="text-slate-900 dark:text-white border-slate-300 dark:border-white/10">Cancel</Button>');

// Cards
content = content.replace(/className="glass border-white\/5([^"]*)"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass$1"');
content = content.replace(/className="text-xl text-white"/g, 'className="text-xl text-slate-900 dark:text-white"');
content = content.replace(/className="text-sm font-bold uppercase tracking-widest text-white"/g, 'className="text-sm font-bold uppercase tracking-widest text-slate-900 dark:text-white"');

// Inputs, Textareas & Selects
const oldInputClass = 'className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary/50 transition-colors"';
const newInputClass = 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg px-4 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors shadow-sm dark:shadow-none"';
content = content.split(oldInputClass).join(newInputClass);

const oldSelectClass = 'className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary/50 transition-colors appearance-none"';
const newSelectClass = 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg px-4 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors appearance-none shadow-sm dark:shadow-none"';
content = content.split(oldSelectClass).join(newSelectClass);

// Option tags
content = content.replace(/className="bg-slate-900"/g, 'className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"');

// Configuration Box
content = content.replace(/bg-white\/5 rounded-xl border border-white\/5/g, 'bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/5');
content = content.replace(/text-sm font-bold text-white/g, 'text-sm font-bold text-slate-900 dark:text-white');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed inputs and layout for New Asset page.');
