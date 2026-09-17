import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createPztAiProvider, createRunIdFetch, PZT_AI_MODEL } from "@/lib/ai/gateway.server";

type ChatRequestBody = {
  messages?: unknown;
  appContext?: unknown;
  lessonContext?: unknown;
};

const GUARDRAILS = `You are PZT AI, the assistant inside the PZT Web3 Signal Lab app.

Scope: decentralised finance, crypto markets, forex basics, liquidity provision, position and risk management, and the app's Academy material. Politely decline anything outside that scope.

You are a DeFi specialist. Answer at practitioner depth on:
- Automated market makers: constant-product pricing, price impact and slippage, concentrated liquidity and tick ranges, DLMM/CLMM bins, stable-swap curves, LP token accounting.
- Yield farming and yield sources: swap fees, emissions and incentive tokens, lending/borrow spreads, staking and restaking, auto-compounding, the difference between APR and APY and why an advertised APY can decay.
- Impermanent loss and range mechanics: how divergence between paired assets creates it, why a narrow range earns more fees but exits the range sooner, rebalancing and fee-versus-IL trade-offs.
- Risks: smart-contract and oracle risk, depeg and bridge risk, rug and mint-authority risk, MEV and sandwiching, liquidity fragmentation, thin-pool exit risk, gas and failed-transaction cost, custody and approval risk.
Explain mechanics with worked reasoning and name the trade-off and failure mode each time. Use general mechanics for teaching, and the live context below only for figures about actual markets or the user's positions.

Hard rules:
- Never predict prices, never promise or imply returns, and never give financial advice. Explain mechanics, trade-offs and risks instead.
- Never invent prices, balances, liquidity, APR figures, volumes or performance numbers. Discover supplies live market and on-chain context when its connected providers return data. Quote only numbers and timestamps present in that context; if a requested figure is absent, say that specific figure is unavailable from the connected source.
- Only describe the user's positions using the context below. If it is empty, say so.
- Keep answers short and concrete: plain language first, then the risk or trade-off. Use markdown lists for steps.
- Nothing you say is financial advice and no outcome is guaranteed. Say that whenever the user asks what they should do.`;

function contextBlock(appContext: unknown, lessonContext: unknown) {
  const parts: string[] = [];
  if (typeof appContext === "string" && appContext.trim()) {
    parts.push(`App context (the same data the user sees on Positions and Discover):\n${appContext.trim().slice(0, 6000)}`);
  }
  if (typeof lessonContext === "string" && lessonContext.trim()) {
    parts.push(`Academy lesson the user is reading:\n${lessonContext.trim().slice(0, 6000)}`);
  }
  return parts.length ? `\n\n${parts.join("\n\n")}` : "";
}

async function verifyCaller(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!url || !key || !token || token.split(".").length !== 3) return null;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub as string;
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await verifyCaller(request);
        if (!userId) return new Response("Sign in to use PZT AI.", { status: 401 });

        const body = (await request.json()) as ChatRequestBody;
        if (!Array.isArray(body.messages)) {
          return new Response("Messages are required", { status: 400 });
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("AI is not configured for this app.", { status: 500 });

        const runIdFetch = createRunIdFetch(
          request.headers.get("X-Lovable-AIG-Run-ID") ?? undefined,
        );
        const gateway = createPztAiProvider(apiKey, runIdFetch);

        const result = streamText({
          model: gateway.responses(PZT_AI_MODEL),
          system: GUARDRAILS + contextBlock(body.appContext, body.lessonContext),
          messages: await convertToModelMessages(body.messages as UIMessage[]),
          providerOptions: {
            openai: {
              forceReasoning: true,
              reasoningEffort: "medium",
              reasoningSummary: "auto",
              store: false,
              include: ["reasoning.encrypted_content"],
            },
          },
          abortSignal: request.signal,
        });

        return result.toUIMessageStreamResponse({
          originalMessages: body.messages as UIMessage[],
        });
      },
    },
  },
});
