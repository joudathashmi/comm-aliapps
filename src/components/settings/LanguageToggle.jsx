import React from 'react';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useLanguage } from '@/lib/i18n/LanguageContext';

export default function LanguageToggle({ compact = false }) {
  const { language, setLanguage, dir, t } = useLanguage();

  return (
    <DropdownMenu dir={dir}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size={compact ? 'icon' : 'default'}
              className={`border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 select-none touch-manipulation ${
                compact ? 'h-12 w-12' : 'h-12 gap-2 px-3'
              }`}
            >
              <Languages className="w-5 h-5 text-gray-600" />
              {!compact && (
                <span className="text-sm font-medium text-gray-700">
                  {language === 'ar' ? 'ع' : 'EN'}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>
          <p>{t('nav.language')}</p>
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align={dir === 'rtl' ? 'start' : 'end'} className="min-w-[140px]">
        <DropdownMenuItem
          onClick={() => setLanguage('ar')}
          className={`cursor-pointer gap-2 ${language === 'ar' ? 'bg-teal-50 text-teal-700' : ''}`}
        >
          <span className="font-medium">ع</span>
          {t('nav.arabic')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setLanguage('en')}
          className={`cursor-pointer gap-2 ${language === 'en' ? 'bg-teal-50 text-teal-700' : ''}`}
        >
          <span className="font-medium">EN</span>
          {t('nav.english')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
