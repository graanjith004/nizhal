// CheckInModel backed by Claude (Haiku 5.5) through the official Anthropic
// SDK. Untested against the live API until an ANTHROPIC_API_KEY secret is
// set; any error falls back to the scripted reply in checkIn.ts.

import Anthropic from "@anthropic-ai/sdk";
import type { CheckInModel, ModelReply } from "../ports.ts";
import { MODEL_ID, SYSTEM_PROMPT, TOOL_DEFINITIONS, buildUserMessage } from "../prompt.ts";

// After 3 failures in a row, skip the model for a minute and use the script.
const breaker = { failures: 0, openUntil: 0 };

export function claudeModel(apiKey: string): CheckInModel {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 8000 });
  return {
    async propose(input): Promise<ModelReply> {
      if (Date.now() < breaker.openUntil) throw new Error("circuit open");
      try {
        const response = await client.messages.create({
          model: MODEL_ID,
          max_tokens: 1024,
          output_config: { effort: "low" },
          system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
          tools: TOOL_DEFINITIONS as unknown as Anthropic.Tool[],
          tool_choice: { type: "auto" },
          messages: [{ role: "user", content: buildUserMessage(input) }],
        } as Anthropic.MessageCreateParamsNonStreaming);

        if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
          throw new Error(`model stopped: ${response.stop_reason}`);
        }
        const calls: ModelReply["calls"] = [];
        const text: string[] = [];
        for (const block of response.content) {
          if (block.type === "tool_use") calls.push({ name: block.name, input: block.input });
          if (block.type === "text") text.push(block.text);
        }
        breaker.failures = 0;
        return { calls, say: text.join(" ").trim(), model: MODEL_ID };
      } catch (e) {
        breaker.failures += 1;
        if (breaker.failures >= 3) {
          breaker.openUntil = Date.now() + 60_000;
          breaker.failures = 0;
        }
        throw e;
      }
    },
  };
}
