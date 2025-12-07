'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { getStoredLanguage, setStoredLanguage, LanguageCode, DEFAULT_LANGUAGE } from '@/lib/translation';

interface TranslationContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  translate: (text: string) => Promise<string>;
  translateBatch: (texts: string[]) => Promise<string[]>;
  isTranslating: boolean;
  translationCache: Map<string, string>;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationCache, setTranslationCache] = useState<Map<string, string>>(new Map());

  // Load language from storage on mount
  useEffect(() => {
    const storedLang = getStoredLanguage();
    setLanguageState(storedLang);
  }, []);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    setStoredLanguage(lang);
    // Clear cache when language changes
    setTranslationCache(new Map());
  }, []);

  const translate = useCallback(async (text: string): Promise<string> => {
    if (!text || text.trim().length === 0) return text;
    if (language === DEFAULT_LANGUAGE) return text;

    // Check cache
    const cacheKey = `${language}:${text}`;
    if (translationCache.has(cacheKey)) {
      return translationCache.get(cacheKey)!;
    }

    try {
      setIsTranslating(true);
      const response = await api.post('/translation/translate', {
        text,
        targetLanguage: language,
        sourceLanguage: DEFAULT_LANGUAGE,
      });

      const translatedText = response.data.data.text || text;
      
      // Update cache
      setTranslationCache(prev => {
        const newCache = new Map(prev);
        newCache.set(cacheKey, translatedText);
        return newCache;
      });

      return translatedText;
    } catch (error) {
      console.error('Translation error:', error);
      return text; // Return original on error
    } finally {
      setIsTranslating(false);
    }
  }, [language, translationCache]);

  const translateBatch = useCallback(async (texts: string[]): Promise<string[]> => {
    if (language === DEFAULT_LANGUAGE) return texts;
    if (texts.length === 0) return texts;

    // Filter out empty texts and check cache
    const nonEmptyTexts = texts.filter(t => t && t.trim().length > 0);
    const results: string[] = [];
    const uncachedTexts: string[] = [];
    const uncachedIndices: number[] = [];

    nonEmptyTexts.forEach((text, index) => {
      const cacheKey = `${language}:${text}`;
      const cached = translationCache.get(cacheKey);
      if (cached) {
        results[index] = cached;
      } else {
        uncachedTexts.push(text);
        uncachedIndices.push(index);
      }
    });

    // Translate uncached texts
    if (uncachedTexts.length > 0) {
      try {
        setIsTranslating(true);
        const response = await api.post('/translation/translate', {
          texts: uncachedTexts,
          targetLanguage: language,
          sourceLanguage: DEFAULT_LANGUAGE,
        });

        const translations = response.data.data.texts || uncachedTexts;

        // Update cache and results
        setTranslationCache(prev => {
          const newCache = new Map(prev);
          uncachedTexts.forEach((text, index) => {
            const cacheKey = `${language}:${text}`;
            newCache.set(cacheKey, translations[index]);
          });
          return newCache;
        });

        // Map translations back to results
        uncachedIndices.forEach((originalIndex, batchIndex) => {
          results[originalIndex] = translations[batchIndex] || uncachedTexts[batchIndex];
        });
      } catch (error) {
        console.error('Batch translation error:', error);
        // Fallback to original texts
        uncachedIndices.forEach((originalIndex, batchIndex) => {
          results[originalIndex] = uncachedTexts[batchIndex];
        });
      } finally {
        setIsTranslating(false);
      }
    }

    // Map back to original array (preserving empty strings)
    const finalResults: string[] = [];
    let resultIndex = 0;
    texts.forEach((text) => {
      if (text && text.trim().length > 0) {
        finalResults.push(results[resultIndex] || text);
        resultIndex++;
      } else {
        finalResults.push(text);
      }
    });

    return finalResults;
  }, [language, translationCache]);

  return (
    <TranslationContext.Provider
      value={{
        language,
        setLanguage,
        translate,
        translateBatch,
        isTranslating,
        translationCache,
      }}
    >
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within TranslationProvider');
  }
  return context;
}

