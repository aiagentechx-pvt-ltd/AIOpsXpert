const fs = require('fs');
const file = 'apps/web/src/app/assets/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Remove hardcoded data
const mockAssetsBlock = `
    const mockAssets: AssetResponseDto[] = [
      {
        id: '1',
        name: 'Excavator X100',
        description: 'Heavy duty excavator for site A',
        categoryId: 'cat-1',
        status: 'active' as any,
        ownership: 'owned' as any,
        requiresCalibration: true,
        currencyCode: 'USD',
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: '2',
        name: 'Delivery Truck T-40',
        description: 'Logistics fleet vehicle',
        categoryId: 'cat-2',
        status: 'in_service' as any,
        ownership: 'leased' as any,
        requiresCalibration: false,
        currencyCode: 'USD',
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: '3',
        name: 'CNC Milling Machine',
        description: 'Precision machining unit',
        categoryId: 'cat-3',
        status: 'maintenance' as any,
        ownership: 'owned' as any,
        requiresCalibration: true,
        currencyCode: 'USD',
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

    ];

    setAssets(mockAssets);
`;

content = content.replace(mockAssetsBlock, `
    const loadData = async () => {
      try {
        const data = await assetClient.listAssets();
        setAssets(Array.isArray(data) ? data : ((data as any)?.data ?? []));
      } catch (err) {
        setAssets([]);
      }
    };
    loadData();
`);

// 2. Fix Table Headers & Classes
content = content.replace(/className="table-wrapper glass border-white\/5 overflow-hidden"/g, 'className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass overflow-hidden"');
content = content.replace(/className="bg-white\/\[0\.02\]"/g, 'className="bg-slate-50 dark:bg-white/[0.02]"');
content = content.replace(/className="border-white\/5 hover:bg-transparent"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-transparent"');
content = content.replace(/className="w-\[100px\] text-white"/g, 'className="w-[100px] text-slate-900 dark:text-white"');
content = content.replace(/className="text-white"/g, 'className="text-slate-900 dark:text-white"');
content = content.replace(/className="text-right text-white"/g, 'className="text-right text-slate-900 dark:text-white"');
content = content.replace(/className="border-white\/5 table-row-hover"/g, 'className="border-slate-200 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"');
content = content.replace(/className="font-medium text-white"/g, 'className="font-medium text-slate-900 dark:text-white"');
content = content.replace(/<div className="text-white font-medium">\{asset\.name\}<\/div>/g, '<div className="text-slate-900 dark:text-white font-medium">{asset.name}</div>');
content = content.replace(/bg-white\/5 flex items-center justify-center border border-white\/10/g, 'bg-slate-50 dark:bg-white/5 flex items-center justify-center border border-slate-200 dark:border-white/10');

// 3. Fix Card Grid View
content = content.replace(/className="glass border-white\/5 hover:border-primary\/50 transition-all group"/g, 'className="bg-white dark:bg-card border-slate-200 dark:border-white/5 shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group"');
content = content.replace(/<CardTitle className="text-lg font-bold text-white font-heading">\{asset\.name\}<\/CardTitle>/g, '<CardTitle className="text-lg font-bold text-slate-900 dark:text-white font-heading">{asset.name}</CardTitle>');
content = content.replace(/<div className="font-semibold text-white">/g, '<div className="font-semibold text-slate-900 dark:text-white">');
content = content.replace(/border-t border-white\/5/g, 'border-t border-slate-200 dark:border-white/5');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed assets page data and table styling.');
