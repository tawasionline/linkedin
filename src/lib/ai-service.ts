import OpenAI from 'openai';

// Initialize OpenAI client
function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set in environment variables');
  }
  return new OpenAI({ apiKey });
}

export interface StyleProfile {
  samples: string[];
  tone: string;
  commonPhrases: string[];
}

export interface SentimentResult {
  sentiment: 'positive' | 'neutral' | 'negative';
  score: number;
  confidence: number;
}

export interface ReplyGeneration {
  content: string;
  styleMatchScore: number;
  confidenceScore: number;
  isNegative: boolean;
}

/**
 * Analyze sentiment of a comment
 */
export async function analyzeSentiment(comment: string): Promise<SentimentResult> {
  const openai = getOpenAIClient();

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a sentiment analysis expert. Analyze the sentiment of LinkedIn comments.
Return ONLY a JSON object with no additional text in this exact format:
{
  "sentiment": "positive" | "neutral" | "negative",
  "score": <number between -1 and 1>,
  "confidence": <number between 0 and 1>
}

Guidelines:
- positive (0.3 to 1): Compliments, agreements, supportive messages, genuine praise
- neutral (-0.3 to 0.3): Factual comments, questions, neutral observations
- negative (-1 to -0.3): Criticism, complaints, sarcasm, passive-aggressive remarks, disagreements with harsh tone`
      },
      {
        role: 'user',
        content: `Analyze the sentiment of this LinkedIn comment:\n\n"${comment}"`
      }
    ],
    temperature: 0.3,
    max_tokens: 100
  });

  try {
    const response = completion.choices[0]?.message?.content || '';
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return { sentiment: 'neutral', score: 0, confidence: 0.5 };
  } catch {
    return { sentiment: 'neutral', score: 0, confidence: 0.5 };
  }
}

/**
 * Generate a reply that mimics the user's writing style
 */
export async function generateStyleMatchingReply(
  postContent: string,
  comment: string,
  commenterName: string,
  styleSamples: string[],
  isNegative: boolean
): Promise<ReplyGeneration> {
  const openai = getOpenAIClient();

  const styleContext = styleSamples.length > 0
    ? `Here are examples of how you typically write on LinkedIn:\n${styleSamples.map((s, i) => `${i + 1}. "${s}"`).join('\n')}`
    : 'Write in a professional but friendly LinkedIn style.';

  const negativeGuidance = isNegative
    ? `\n\nIMPORTANT: This comment appears to be negative or critical. Respond professionally and diplomatically. Do not be defensive. Acknowledge their perspective and offer to continue the conversation constructively.`
    : '';

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a LinkedIn user's AI assistant. Generate a reply to a comment on their post that perfectly mimics their writing style.

${styleContext}

Guidelines:
- Match the user's typical tone, sentence structure, and length
- Be authentic and genuine
- Keep it concise but meaningful (typically 1-3 sentences)
- Use similar emoji patterns if they tend to use them
- Respond directly to what the commenter said
- Be grateful for engagement${negativeGuidance}

Return ONLY a JSON object with no additional text:
{
  "content": "your reply here",
  "styleMatchScore": <number 0-1>,
  "confidenceScore": <number 0-1>
}`
      },
      {
        role: 'user',
        content: `Post: "${postContent}"

Comment from ${commenterName}: "${comment}"

Generate a reply that matches my style.`
      }
    ],
    temperature: 0.7,
    max_tokens: 200
  });

  try {
    const response = completion.choices[0]?.message?.content || '';
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        ...result,
        isNegative
      };
    }
    return {
      content: 'Thank you for your comment! I appreciate your thoughts.',
      styleMatchScore: 0.5,
      confidenceScore: 0.5,
      isNegative
    };
  } catch {
    return {
      content: 'Thank you for your comment! I appreciate your thoughts.',
      styleMatchScore: 0.5,
      confidenceScore: 0.5,
      isNegative
    };
  }
}

/**
 * Analyze writing style from samples
 */
export async function analyzeWritingStyle(samples: string[]): Promise<{
  tone: string;
  characteristics: string[];
  suggestions: string[];
}> {
  const openai = getOpenAIClient();

  if (samples.length === 0) {
    return {
      tone: 'Professional',
      characteristics: [],
      suggestions: ['Add some writing samples to help the AI learn your style!']
    };
  }

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a writing style analyst. Analyze the given LinkedIn writing samples and identify the author's unique style characteristics.

Return ONLY a JSON object:
{
  "tone": "brief description of overall tone",
  "characteristics": ["list of 3-5 key style characteristics"],
  "suggestions": ["optional tips for improving the style profile"]
}`
      },
      {
        role: 'user',
        content: `Analyze these writing samples:\n\n${samples.map((s, i) => `Sample ${i + 1}: "${s}"`).join('\n\n')}`
      }
    ],
    temperature: 0.5,
    max_tokens: 300
  });

  try {
    const response = completion.choices[0]?.message?.content || '';
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return {
      tone: 'Professional',
      characteristics: ['Friendly', 'Concise'],
      suggestions: []
    };
  } catch {
    return {
      tone: 'Professional',
      characteristics: ['Friendly', 'Concise'],
      suggestions: []
    };
  }
}

/**
 * Generate improvement suggestions for a reply
 */
export async function suggestImprovements(
  originalReply: string,
  postContent: string,
  comment: string,
  styleSamples: string[]
): Promise<string[]> {
  const openai = getOpenAIClient();

  const styleContext = styleSamples.length > 0
    ? `User's typical style:\n${styleSamples.slice(0, 3).map(s => `"${s}"`).join('\n')}`
    : '';

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a LinkedIn reply coach. Suggest improvements for a draft reply.

Return ONLY a JSON array of 2-3 specific improvement suggestions:
["suggestion 1", "suggestion 2", "suggestion 3"]`
      },
      {
        role: 'user',
        content: `Post: "${postContent}"
Comment: "${comment}"
Draft Reply: "${originalReply}"
${styleContext}

Suggest improvements.`
      }
    ],
    temperature: 0.5,
    max_tokens: 200
  });

  try {
    const response = completion.choices[0]?.message?.content || '';
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return [];
  } catch {
    return [];
  }
}
