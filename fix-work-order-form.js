const fs = require('fs');
const file = 'apps/web/src/app/work-orders/new/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Title & Buttons
content = content.replace('text-4xl font-bold text-white', 'text-4xl font-bold text-slate-900 dark:text-white');
content = content.replace('<Button variant="outline" onClick={() => router.back()}>Cancel</Button>', '<Button variant="outline" onClick={() => router.back()} className="text-slate-900 dark:text-white border-slate-300 dark:border-white/10">Cancel</Button>');

// Cards
content = content.replace(/className="glass border-white\/5([^"]*)"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass$1"');
content = content.replace(/className="bg-white\/\[0\.02\] border-b border-white\/5([^"]*)"/g, 'className="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/5$1"');
content = content.replace(/className="text-xl text-white"/g, 'className="text-xl text-slate-900 dark:text-white"');

// Inputs & Textareas
content = content.replace(/className="w-full bg-white\/5 border border-white\/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary\/50 transition-colors"/g, 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg px-4 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors shadow-sm dark:shadow-none"');
content = content.replace(/className="bg-white\/5 border border-white\/10 rounded-full pl-9 pr-4 py-1\.5 text-xs text-white focus:outline-none focus:border-primary\/50 transition-all w-48"/g, 'className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-full pl-9 pr-4 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all w-48 shadow-sm dark:shadow-none"');

// Asset List
content = content.replace(/hover:bg-white\/\[0\.02\] transition-colors \$\{formData\.assetIds\.includes\(asset\.id\) \? 'bg-primary\/5' : ''\}/g, "hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors ${formData.assetIds.includes(asset.id) ? 'bg-primary/5 dark:bg-primary/10' : ''}");
content = content.replace(/border-white\/20/g, 'border-slate-300 dark:border-white/20');
content = content.replace(/text-sm font-bold text-white/g, 'text-sm font-bold text-slate-900 dark:text-white');

// Select Type & Priority
content = content.replace(/className="w-full bg-slate-900 border border-white\/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary\/50 transition-colors"/g, 'className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg px-4 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors shadow-sm dark:shadow-none"');
content = content.replace(/'bg-white\/5 border-white\/10 text-muted-foreground hover:border-white\/20'/g, "'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 hover:border-slate-300 dark:hover:border-white/20 shadow-sm dark:shadow-none'");

// Estimated Time
content = content.replace(/text-sm font-bold uppercase tracking-widest text-white/g, 'text-sm font-bold uppercase tracking-widest text-slate-900 dark:text-white');
content = content.replace(/bg-white\/5 rounded-xl border border-white\/5/g, 'bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/5');
content = content.replace(/text-xs font-bold text-white/g, 'text-xs font-bold text-slate-900 dark:text-white');
content = content.replace(/<span className="text-white">/g, '<span className="text-slate-900 dark:text-white">');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed inputs and layout for New Work Order page.');
