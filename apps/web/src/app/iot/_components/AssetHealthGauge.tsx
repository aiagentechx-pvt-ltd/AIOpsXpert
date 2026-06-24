import { Activity, TrendingUp, TrendingDown, Minus } from 'lucide-react';

export function AssetHealthGauge({ assetName, score, trend }: { assetName: string; score: number; trend: 'up' | 'down' | 'stable' }) {
  // Determine color based on score
  const colorClass = score >= 80 ? 'text-emerald-500' : score >= 50 ? 'text-amber-500' : 'text-red-500';
  const bgClass = score >= 80 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500';

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg dark:border-slate-800">
      <div className="flex items-center space-x-4">
        <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-full">
          <Activity className={`h-5 w-5 ${colorClass}`} />
        </div>
        <div>
          <h4 className="font-medium text-slate-900 dark:text-slate-100">{assetName}</h4>
          <div className="flex items-center mt-1 space-x-2">
            <span className="text-2xl font-bold">{score}</span>
            <span className="text-sm text-slate-500">/ 100</span>
          </div>
        </div>
      </div>
      
      <div className="flex flex-col items-end">
        <div className="flex items-center space-x-1 text-sm font-medium text-slate-500">
          {trend === 'up' && <TrendingUp className="h-4 w-4 text-emerald-500" />}
          {trend === 'down' && <TrendingDown className="h-4 w-4 text-red-500" />}
          {trend === 'stable' && <Minus className="h-4 w-4 text-slate-400" />}
          <span className="capitalize">{trend}</span>
        </div>
        
        {/* Simple progress bar representation */}
        <div className="w-24 h-2 mt-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div className={`h-full ${bgClass}`} style={{ width: `${score}%` }} />
        </div>
      </div>
    </div>
  );
}
