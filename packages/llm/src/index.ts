import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const anthropic = new Anthropic();

// The specific Haiku model requested for the eval
const MODEL = "claude-haiku-4-5-20251001";

export interface ExtractionResult<T> {
  data: T;
  attempts: number;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
  };
}

/**
 * @param transcript The raw doctor-patient text.
 * @param systemPrompt The instructions (Zero-shot, Few-shot, etc.)
 * @param jsonSchema The raw schema.json provided in your assignment.
 * @param zodSchema The Zod version of the schema (for strict runtime validation).
 */
export async function extractClinicalData<T>(
  transcript: string,
  systemPrompt: string,
  jsonSchema: Record<string, unknown>,
  zodSchema: z.ZodType<T>
): Promise<ExtractionResult<T>> {
  
  const MAX_ATTEMPTS = 3;
  let attempts = 0;

  // 1. SETUP MESSAGES
  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `Please extract the clinical data from the following transcript:\n\n<transcript>\n${transcript}\n</transcript>`,
    },
  ];

  // 2. SETUP PROMPT CACHING
  const systemBlock: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: systemPrompt,
      cache_control: { type: "ephemeral" }, 
    },
  ];

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheCreationTokens = 0;
  let totalCacheReadTokens = 0;

  // 3. THE RETRY LOOP
  while (attempts < MAX_ATTEMPTS) {
    attempts++;
    console.log(`[LLM] Attempt ${attempts}/${MAX_ATTEMPTS} for transcript...`);

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: systemBlock,
      messages: messages,
      // 4. TOOL USE (Forced Structured Output)
      tools: [
        {
          name: "save_medical_record",
          description: "Saves the extracted clinical data into the database.",
          input_schema: jsonSchema as Anthropic.Tool.InputSchema,
        },
      ],
      tool_choice: { type: "tool", name: "save_medical_record" },
    });

    // Add usage stats for this specific API call
    totalInputTokens += response.usage.input_tokens;
    totalOutputTokens += response.usage.output_tokens;
    totalCacheCreationTokens += response.usage.cache_creation_input_tokens || 0;
    totalCacheReadTokens += response.usage.cache_read_input_tokens || 0;

    const toolBlock = response.content.find(
      (block) => block.type === "tool_use" && block.name === "save_medical_record"
    );

    if (!toolBlock || toolBlock.type !== "tool_use") {
      throw new Error("Fatal: Claude failed to use the required tool.");
    }

    // 5. VALIDATION
    try {
      const parsedData = zodSchema.parse(toolBlock.input);

      return {
        data: parsedData,
        attempts,
        usage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          cacheCreationTokens: totalCacheCreationTokens,
          cacheReadTokens: totalCacheReadTokens,
        },
      };
    } catch (error) {
      // 6. ERROR FEEDBACK 
      if (error instanceof z.ZodError) {
        console.warn(`[LLM] Validation failed on attempt ${attempts}. Asking Claude to fix it...`);
        
        messages.push({ role: "assistant", content: response.content });
        
        messages.push({
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: toolBlock.id,
              is_error: true,
              content: `JSON Schema validation failed. Please fix these errors and try again:\n${JSON.stringify(error.issues, null, 2)}`,
            },
          ],
        });
      } else {
        // If it's not a Zod error (e.g., bad JSON syntax), throw it completely
        throw error;
      }
    }
  }

  // If we exit the while loop, it means we hit 3 attempts and still failed.
  throw new Error(`Failed to extract valid JSON after ${MAX_ATTEMPTS} attempts.`);
}