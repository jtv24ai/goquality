// Translation utilities and types

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
] as const;

export type LanguageCode = typeof SUPPORTED_LANGUAGES[number]['code'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

/**
 * Get language from localStorage or browser
 */
export function getStoredLanguage(): LanguageCode {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  
  const stored = localStorage.getItem('preferredLanguage');
  if (stored && SUPPORTED_LANGUAGES.some(lang => lang.code === stored)) {
    return stored as LanguageCode;
  }

  // Try to detect from browser
  const browserLang = navigator.language.split('-')[0];
  const matched = SUPPORTED_LANGUAGES.find(lang => lang.code === browserLang);
  return matched ? matched.code : DEFAULT_LANGUAGE;
}

/**
 * Store language preference
 */
export function setStoredLanguage(language: LanguageCode): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('preferredLanguage', language);
  }
}

