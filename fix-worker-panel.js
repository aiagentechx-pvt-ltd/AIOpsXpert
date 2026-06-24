const fs = require('fs');
const file = 'apps/web/src/components/workforce/WorkerAvailabilityPanel.tsx';
let content = fs.readFileSync(file, 'utf8');

// Card
content = content.replace(/className="glass border-white\/5 bg-black\/20"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass dark:bg-black/20"');
content = content.replace(/className="text-lg font-heading text-white flex items-center gap-2"/g, 'className="text-lg font-heading text-slate-900 dark:text-white flex items-center gap-2"');

// Inputs & Select
content = content.replace(/className="pl-7 h-8 text-xs bg-white\/5 border-white\/10"/g, 'className="pl-7 h-8 text-xs bg-white dark:bg-slate-900 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-primary focus:ring-1 focus:ring-primary shadow-sm dark:shadow-none"');
content = content.replace(/className="h-8 w-\[110px\] text-xs bg-white\/5 border-white\/10"/g, 'className="h-8 w-[110px] text-xs bg-white dark:bg-slate-900 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white focus:border-primary focus:ring-1 focus:ring-primary shadow-sm dark:shadow-none"');

// Select Content
content = content.replace(/<SelectContent>/g, '<SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 shadow-md">');
content = content.replace(/<SelectItem value="all">/g, '<SelectItem value="all" className="focus:bg-slate-100 dark:focus:bg-white/10">');
content = content.replace(/<SelectItem value="available">/g, '<SelectItem value="available" className="focus:bg-slate-100 dark:focus:bg-white/10">');
content = content.replace(/<SelectItem value="assigned">/g, '<SelectItem value="assigned" className="focus:bg-slate-100 dark:focus:bg-white/10">');
content = content.replace(/<SelectItem value="on break">/g, '<SelectItem value="on break" className="focus:bg-slate-100 dark:focus:bg-white/10">');
content = content.replace(/<SelectItem value="offline">/g, '<SelectItem value="offline" className="focus:bg-slate-100 dark:focus:bg-white/10">');

// Worker List
content = content.replace(/border border-white\/5 bg-white\/\[0\.02\] hover:bg-white\/\[0\.04\] transition-colors/g, 'border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors');
content = content.replace(/<div className="text-sm font-semibold text-white">\{worker\.name\}<\/div>/g, '<div className="text-sm font-semibold text-slate-900 dark:text-white">{worker.name}</div>');
content = content.replace(/className="text-\[9px\] px-1 py-0\.5 rounded bg-white\/5 text-muted-foreground"/g, 'className="text-[9px] px-1 py-0.5 rounded bg-slate-200 dark:bg-white/5 text-slate-700 dark:text-muted-foreground"');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed inputs and layout for WorkerAvailabilityPanel.');
