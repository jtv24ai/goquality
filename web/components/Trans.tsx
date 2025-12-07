'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from '@/contexts/TranslationContext';

interface TransProps {
  children: string;
  fallback?: string;
}

/**
 * Component that automatically translates its text content
 */
export default function Trans({ children, fallback }: TransProps) {
  const { translate, language } = useTranslation();
  const [translatedText, setTranslatedText] = useState<string>(children);

  useEffect(() => {
    if (language === 'en') {
      setTranslatedText(children);
      return;
    }

    translate(children).then(setTranslatedText);
  }, [children, language, translate]);

  return <>{translatedText || fallback || children}</>;
}

/**
 * Hook for translating text in components
 */
export function useTrans() {
  const { translate, translateBatch, language } = useTranslation();

  const t = async (text: string): Promise<string> => {
    if (language === 'en') return text;
    return translate(text);
  };

  const tBatch = async (texts: string[]): Promise<string[]> => {
    if (language === 'en') return texts;
    return translateBatch(texts);
  };

  return { t, tBatch, language };
}

