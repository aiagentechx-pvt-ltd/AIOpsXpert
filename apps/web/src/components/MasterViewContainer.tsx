'use client';

import React, { useState } from 'react';
import {
  LayoutGrid,
  Table as TableIcon,
  Search,
  Filter,
  Download,
  Plus,
  FileSpreadsheet,
  FileText,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';

interface MasterViewContainerProps {
  title: string;
  onAdd?: () => void;
  onSearch: (term: string) => void;
  onExport?: (format: 'excel' | 'pdf') => void;
  hideActions?: boolean;
  customActions?: React.ReactNode;
  children: (viewMode: 'table' | 'grid') => React.ReactNode;
}

export const MasterViewContainer: React.FC<MasterViewContainerProps> = ({
  title,
  onAdd,
  onSearch,
  onExport,
  hideActions,
  customActions,
  children,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    onSearch(e.target.value);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">{title}</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage and monitor your industrial assets and site master data.</p>
        </div>
        {!hideActions && (
          <div className="flex items-center gap-2">
            {customActions}
            {!customActions && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      className="bg-white dark:bg-card text-foreground border-slate-300 dark:border-border shadow-sm dark:shadow-none hover:bg-slate-50 dark:hover:bg-background"
                    >
                      <Download className="mr-2 h-4 w-4" /> Export <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="bg-white dark:bg-card text-foreground border-slate-300 dark:border-border shadow-sm dark:shadow-none hover:bg-slate-50 dark:hover:bg-background"
                  >
                    <DropdownMenuItem onClick={() => onExport?.('excel')} className="cursor-pointer">
                      <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel (.xlsx)
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onExport?.('pdf')} className="cursor-pointer">
                      <FileText className="mr-2 h-4 w-4" /> PDF (.pdf)
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button onClick={onAdd} className="btn-premium">
                  <Plus className="mr-2 h-4 w-4" /> Add New
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls Section */}
      <div className="bg-white dark:bg-card p-4 rounded-xl flex flex-col md:flex-row gap-4 items-center justify-between border border-slate-200 dark:border-border shadow-sm dark:shadow-none">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={`Search ${title.toLowerCase()}...`}
            className="pl-10 bg-input border-border text-foreground focus-visible:ring-primary h-10"
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex p-1 bg-input rounded-lg border border-border">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('table')}
              className={`h-8 px-3 ${viewMode === 'table' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              <TableIcon className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('grid')}
              className={`h-8 px-3 ${viewMode === 'grid' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            className="bg-white dark:bg-card text-foreground border-slate-300 dark:border-border shadow-sm dark:shadow-none hover:bg-slate-50 dark:hover:bg-background h-10"
          >
            <Filter className="mr-2 h-4 w-4" /> Filters <Badge className="ml-2 bg-primary/20 text-primary border-none">2</Badge>
          </Button>
        </div>
      </div>

      {/* Main View Area */}
      <div className="relative min-h-[400px]">{children(viewMode)}</div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between px-2 py-4 border-t border-border">
        <p className="text-sm text-muted-foreground">Showing 1 to 10 of 42 entries</p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled
            className="bg-white dark:bg-card text-foreground border-slate-300 dark:border-border shadow-sm dark:shadow-none hover:bg-slate-50 dark:hover:bg-background"
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="bg-white dark:bg-card text-foreground border-slate-300 dark:border-border shadow-sm dark:shadow-none hover:bg-slate-50 dark:hover:bg-background"
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
};
