import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence?: number;
}

/**
 * Translate text using GPT
 */
export async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage: string = 'en'
): Promise<string> {
  try {
    const languageNames: Record<string, string> = {
      en: 'English',
      es: 'Spanish',
      fr: 'French',
      de: 'German',
      zh: 'Chinese (Simplified)',
      ja: 'Japanese',
      pt: 'Portuguese',
      it: 'Italian',
      ru: 'Russian',
      ko: 'Korean',
      ar: 'Arabic',
      hi: 'Hindi',
    };

    const targetLangName = languageNames[targetLanguage] || targetLanguage;
    const sourceLangName = languageNames[sourceLanguage] || sourceLanguage;

    const prompt = `Translate the following text from ${sourceLangName} to ${targetLangName}. Return only the translated text, no explanations or additional text.

Text to translate:
${text}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a professional translator. Return only the translated text.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    });

    const translatedText = response.choices[0]?.message?.content?.trim() || text;
    return translatedText;
  } catch (error) {
    console.error('Error translating text:', error);
    // Return original text on error
    return text;
  }
}

/**
 * Translate multiple texts in batch
 */
export async function translateBatch(
  texts: string[],
  targetLanguage: string,
  sourceLanguage: string = 'en'
): Promise<string[]> {
  try {
    // Filter out empty strings
    const nonEmptyTexts = texts.filter(t => t && t.trim().length > 0);
    
    if (nonEmptyTexts.length === 0) {
      return texts;
    }

    const languageNames: Record<string, string> = {
      en: 'English',
      es: 'Spanish',
      fr: 'French',
      de: 'German',
      zh: 'Chinese (Simplified)',
      ja: 'Japanese',
      pt: 'Portuguese',
      it: 'Italian',
      ru: 'Russian',
      ko: 'Korean',
      ar: 'Arabic',
      hi: 'Hindi',
    };

    const targetLangName = languageNames[targetLanguage] || targetLanguage;
    const sourceLangName = languageNames[sourceLanguage] || sourceLanguage;

    // Create a numbered list for batch translation
    const numberedTexts = nonEmptyTexts.map((text, index) => `${index + 1}. ${text}`).join('\n');

    const prompt = `Translate the following numbered list of texts from ${sourceLangName} to ${targetLangName}. Return the translations in the same numbered format (1. translation, 2. translation, etc.). Return only the numbered translations, no explanations.

Texts to translate:
${numberedTexts}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a professional translator. Return only the numbered translations in the same format.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    });

    const translatedContent = response.choices[0]?.message?.content?.trim() || '';
    
    // Parse numbered translations
    const translatedLines = translatedContent.split('\n').filter(line => line.trim());
    const translations: string[] = [];
    
    for (let i = 0; i < nonEmptyTexts.length; i++) {
      const line = translatedLines[i];
      if (line) {
        // Remove number prefix (e.g., "1. " or "1.")
        const translation = line.replace(/^\d+\.\s*/, '').trim();
        translations.push(translation || nonEmptyTexts[i]);
      } else {
        translations.push(nonEmptyTexts[i]); // Fallback to original
      }
    }

    // Map back to original array (preserving empty strings)
    const result: string[] = [];
    let translationIndex = 0;
    
    for (const text of texts) {
      if (text && text.trim().length > 0) {
        result.push(translations[translationIndex] || text);
        translationIndex++;
      } else {
        result.push(text);
      }
    }

    return result;
  } catch (error) {
    console.error('Error in batch translation:', error);
    // Return original texts on error
    return texts;
  }
}

