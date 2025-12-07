# Translation Feature Requirements

## Overview
Add built-in translation functionality to the web UI that translates all text on the active page using AI-powered translation with user language selection.

## Requirements

### Translation Method
- **Hybrid Approach**: User selects language from dropdown + AI fallback for missing translations
- User can select their preferred language
- AI (GPT) translates content on-the-fly
- Cache translations to reduce API calls and improve performance

### Translation Scope
Translate **everything** on the active page:
- **UI Text**: Buttons, labels, menus, messages, form placeholders
- **User-Entered Data**: Inspection values, comments, notes
- **Lookup Values**: Customer names, grower names, facility names, etc.
- **Spec Names**: Spec names and descriptions
- **Inspection Plan Names**: Plan names and field labels
- **Dynamic Content**: All data displayed on the page

## Implementation Plan

### Backend Components

1. **Translation Service** (`backend/src/services/ai/translationService.ts`)
   - Use GPT-4 or GPT-3.5 for translation
   - Batch translation for efficiency
   - Cache translations in database or Redis
   - Support for multiple languages

2. **Translation Cache Model** (Prisma schema)
   - Store translated text with source language, target language, and original text
   - Reduce API calls for repeated translations

3. **Translation API Endpoint** (`backend/src/routes/translation.ts`)
   - `POST /api/translation/translate` - Translate text or array of texts
   - Accept language code and text(s) to translate
   - Return translated text(s)
   - Check cache first, then use AI if not cached

### Frontend Components

1. **Language Selector Component**
   - Dropdown in header/navigation
   - List of supported languages
   - Persist selection in localStorage
   - Trigger re-translation on language change

2. **Translation Context/Hook**
   - React Context or custom hook for current language
   - Translation function: `t(text, options?)`
   - Auto-translate component for wrapping content

3. **Translation Wrapper Components**
   - `<Trans>` component for static text
   - Auto-translate for dynamic content
   - Loading states during translation

4. **Translation Integration**
   - Wrap all UI text with translation
   - Translate data as it's fetched from API
   - Translate form labels and placeholders
   - Translate error messages

## Supported Languages

Initial support for common languages:
- English (default)
- Spanish
- French
- German
- Chinese (Simplified)
- Japanese
- Portuguese
- And more as needed

## Technical Implementation

### Translation Flow

1. User selects language from dropdown
2. Language preference saved to localStorage
3. On page load:
   - Fetch all text content
   - Check translation cache
   - For uncached items, call translation API
   - Display translated content
4. As user navigates:
   - Translate new page content
   - Use cached translations when available

### Caching Strategy

- Cache translations in database table
- Key: `sourceLanguage_targetLanguage_originalText_hash`
- Store translations to avoid re-translating same text
- Cache expiration (optional, for dynamic content)

### Performance Considerations

- Batch translation requests
- Lazy load translations (translate visible content first)
- Show loading states during translation
- Pre-translate common UI elements
- Cache aggressively for static content

## Files to Create

### Backend
- `backend/src/services/ai/translationService.ts` - Translation logic
- `backend/src/routes/translation.ts` - Translation API
- `backend/prisma/schema.prisma` - Add TranslationCache model

### Frontend
- `web/components/LanguageSelector.tsx` - Language dropdown
- `web/contexts/TranslationContext.tsx` - Translation context
- `web/hooks/useTranslation.ts` - Translation hook
- `web/components/Trans.tsx` - Translation wrapper component
- `web/lib/translation.ts` - Translation utilities

## User Experience

- Language selector always visible in header
- Smooth transition when changing languages
- Loading indicator during translation
- Fallback to English if translation fails
- Remember user's language preference across sessions

