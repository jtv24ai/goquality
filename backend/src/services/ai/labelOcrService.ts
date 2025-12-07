import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Extract text from label image using GPT-4 Vision
 */
export async function extractTextFromLabel(imageBase64: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4-vision-preview',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all visible text from this label image. Return only the raw text content, preserving line breaks and structure. Do not interpret or format the text, just extract it exactly as it appears.',
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
      max_tokens: 1000,
    });

    const extractedText = response.choices[0]?.message?.content || '';
    return extractedText;
  } catch (error) {
    console.error('Error extracting text from label:', error);
    throw new Error('Failed to extract text from label image');
  }
}

