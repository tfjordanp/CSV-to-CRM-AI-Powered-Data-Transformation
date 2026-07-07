/**
 * LLM driver using @ai-sdk/deepseek (Vercel AI SDK).
 *
 * Takes an API key, detects the provider from the key prefix,
 * and provides a simple prompt → response driver.
 */
import { generateText } from 'ai';
import { createDeepSeek } from '@ai-sdk/deepseek';

// ─── Provider detection ───────────────────────────────────────────

interface ProviderConfig {
  modelId: string;
}

function detectProvider(apiKey: string): ProviderConfig {
  if (apiKey.startsWith('sk-ant-')) {
    return { modelId: 'claude-sonnet-4-20250514' };
  }
  if (apiKey.startsWith('AIza')) {
    return { modelId: 'gemini-2.0-flash' };
  }
  // Default: DeepSeek (sk- prefix)
  return { modelId: 'deepseek-chat' };
}

// ─── Public API ───────────────────────────────────────────────────

/**
 * Create an LLM prompt function that sends a prompt string and returns
 * the model's text response.
 *
 * Provider is auto-detected from the API key prefix:
 *   - `sk-ant-*` → Anthropic Claude
 *   - `AIza*`    → Google Gemini
 *   - `sk-*`     → DeepSeek (OpenAI-compatible)
 *
 * @param apiKey - The API key for the LLM provider.
 * @returns A function that takes a prompt string and returns the response text.
 */
export async function createLlmPrompt(
  apiKey: string,
): Promise<(prompt: string) => Promise<string>> {
  const { modelId } = detectProvider(apiKey);
  const provider = createDeepSeek({ apiKey });

  return async (prompt: string): Promise<string> => {
    const { text } = await generateText({
      model: provider(modelId),
      prompt,
    });
    return text;
  };
}
