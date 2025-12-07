import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface CountingResult {
  count: number;
  confidence: number;
  description?: string;
}

/**
 * Count items in an image using GPT-4 Vision
 */
export async function countItemsInImage(
  imageBase64: string,
  itemDescription?: string
): Promise<CountingResult> {
  try {
    const prompt = itemDescription
      ? `Count the number of ${itemDescription} in this image. Return a JSON object with "count" (number) and "confidence" (0-1) and optional "description" (string).`
      : `Count the number of items in this image. Return a JSON object with "count" (number) and "confidence" (0-1) and optional "description" (string).`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-vision-preview',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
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
      response_format: { type: 'json_object' },
      max_tokens: 200,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const result: CountingResult = JSON.parse(content);

    // Ensure count is a number and confidence is between 0 and 1
    result.count = Math.round(Number(result.count) || 0);
    result.confidence = Math.max(0, Math.min(1, Number(result.confidence) || 0.5));

    return result;
  } catch (error) {
    console.error('Error counting items in image:', error);
    throw new Error('Failed to count items in image');
  }
}

