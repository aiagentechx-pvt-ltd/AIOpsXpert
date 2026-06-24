"use client";

import React from 'react';
import { useLayout } from './LayoutProvider';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Languages } from 'lucide-react';

const languages = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'si', name: 'සිංහල' },
];

export function LanguageSwitcher() {
  const { locale, setLocale } = useLayout();

  const currentLanguage = languages.find(l => l.code === locale) || languages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="flex items-center gap-2 text-muted-foreground hover:text-white hover:bg-white/10 px-2 h-9">
          <Languages size={18} className="text-primary" />
          <span className="hidden md:inline font-medium">{currentLanguage.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="glass border-border text-white min-w-[120px]">
        {(Array.isArray(languages) ? languages : (languages?.data && Array.isArray(languages.data) ? languages.data : [])).map((lang) => (
          <DropdownMenuItem 
            key={lang.code}
            onClick={() => setLocale(lang.code)}
            className={`cursor-pointer focus:bg-primary/20 focus:text-white ${locale === lang.code ? 'bg-primary/10 text-primary' : ''}`}
          >
            {lang.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
