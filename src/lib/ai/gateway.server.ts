import { createOpenAI } from "@ai-sdk/openai";

/**
 * Lovable AI Gateway provider for the PZT AI assistant.
 *
 * The gateway is stateless, so every request carries the whole conversation and
 * `store: false` is set on the model call. The key never leaves the server.
 */
export const PZT_AI_MODEL = "openai/gpt-6-astra";

/**
 * Wraps `fetch` so the run id the gateway mints on the first call is resent on
 * follow-up calls, which keeps app requests correlated with gateway usage logs.
 */
export function createRunIdFetch(initialRunId?: string | undefined) {
  let runId = initialRunId;
  const wrapped: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    if (runId) headers.set("X-Lovable-AIG-Run-ID", runId);
    const response = await fetch(input, { ...init, headers });
    runId = response.headers.get("X-Lovable-AIG-Run-ID") ?? runId;
    return response;
  };
  return {
    fetch: wrapped,
    get runId() {
      return runId;
    },
  };
}

export function createPztAiProvider(apiKey: string, runIdFetch: ReturnType<typeof createRunIdFetch>) {
  return createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: {
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "vercel-ai-sdk",
    },
    fetch: runIdFetch.fetch,
  });
}
