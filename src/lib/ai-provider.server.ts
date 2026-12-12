import { maskApiKey, parseApiKeysInput } from "./ai-keys";
import type { AiExecutionMeta } from "./types";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const LOVABLE_AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
// Primary: gemini-3-flash-preview (high intelligence + ~1.4s with minimal thinking).
// Secondary: gemini-3.5-flash-lite (~1.1s ultra-fast fallback).
const GEMINI_MODELS = ["gemini-3-flash-preview", "gemini-3.5-flash-lite"] as const;
const LOVABLE_AI_MODEL = "google/gemini-3-flash-preview";
const QUOTA_COOLDOWN_MS = 65_000;

interface KeyEntry {
  key: string;
  slotLabel: string;
  source: "client" | "server-env";
}

// Tracks keys that recently hit quota/rate limit (429 / RESOURCE_EXHAUSTED) so subsequent calls jump straight to the next key.
const keyCooldownUntil = new Map<string, number>();

function collectKeyPool(clientKeys?: string[]): KeyEntry[] {
  const seen = new Set<string>();
  const pool: KeyEntry[] = [];

  const pushKey = (raw: string, source: "client" | "server-env") => {
    for (const k of parseApiKeysInput(raw)) {
      if (!seen.has(k)) {
        seen.add(k);
        pool.push({
          key: k,
          slotLabel: `Chave #${pool.length + 1} (${maskApiKey(k)})`,
          source,
        });
      }
    }
  };

  if (clientKeys) {
    for (const k of clientKeys) pushKey(k, "client");
  }

  const envSources = [
    process.env["GEMINI_API_KEYS"],
    process.env["GEMINI_API_KEY_1"],
    process.env["GEMINI_API_KEY_2"],
    process.env["GEMINI_API_KEY_3"],
    process.env["GEMINI_API_KEY"],
    process.env["GOOGLE_API_KEY"],
  ];
  for (const val of envSources) {
    if (val) pushKey(val, "server-env");
  }

  return pool;
}

function isQuotaOrTransientError(status: number, bodyText: string): boolean {
  if (status === 429 || status === 503 || status === 500) return true;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("overloaded") ||
    lower.includes("too many requests")
  );
}

export interface AiCallOptions {
  systemPrompt: string;
  userPrompt: string;
  conversation?: Array<{ role: "user" | "model"; text: string }> | undefined;
  expectJson?: boolean | undefined;
  temperature?: number | undefined;
  thinkingLevel?: "minimal" | "low" | undefined;
  maxOutputTokens?: number | undefined;
  apiKeys?: string[] | undefined;
}

export interface AiCallResult {
  text: string;
  meta: AiExecutionMeta;
}

function buildAlternatingGeminiContents(
  conversation: Array<{ role: "user" | "model"; text: string }> | undefined,
  userPrompt: string,
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const raw: Array<{ role: "user" | "model"; text: string }> = [
    ...(conversation ?? []).filter((m) => m.text.trim().length > 0),
    { role: "user", text: userPrompt },
  ];

  // Gemini requires first turn to be 'user' and strictly alternating roles.
  const merged: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const item of raw) {
    if (merged.length === 0 && item.role === "model") {
      continue;
    }
    const prev = merged[merged.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts[0] = { text: `${prev.parts[0]?.text ?? ""}\n\n${item.text}` };
    } else {
      merged.push({ role: item.role, parts: [{ text: item.text }] });
    }
  }

  return merged.length > 0 ? merged : [{ role: "user", parts: [{ text: userPrompt }] }];
}

export function getServerAiAvailability(): {
  hasServerGeminiKeys: boolean;
  serverGeminiKeyCount: number;
  hasLovableGateway: boolean;
} {
  const serverPool = collectKeyPool(undefined);
  return {
    hasServerGeminiKeys: serverPool.length > 0,
    serverGeminiKeyCount: serverPool.length,
    hasLovableGateway: Boolean(process.env["LOVABLE_API_KEY"]),
  };
}

export async function callSpaceAi(options: AiCallOptions): Promise<AiCallResult | null> {
  const pool = collectKeyPool(options.apiKeys);
  const now = Date.now();

  // Order keys: non-cooled-down keys first, cooled-down keys last (in case all keys are in cooldown)
  const orderedPool = [
    ...pool.filter((entry) => (keyCooldownUntil.get(entry.key) ?? 0) <= now),
    ...pool.filter((entry) => (keyCooldownUntil.get(entry.key) ?? 0) > now),
  ];

  let rotationsTriggered = 0;
  let lastErrorNote = "";

  // 1. Try Gemini key pool with automatic failover on limit/quota
  for (let i = 0; i < orderedPool.length; i++) {
    const entry = orderedPool[i];
    if (!entry) continue;

    for (const model of GEMINI_MODELS) {
      try {
        const contents = buildAlternatingGeminiContents(options.conversation, options.userPrompt);

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 22_000);

        const res = await fetch(
          `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(entry.key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: options.systemPrompt }],
              },
              contents,
              generationConfig: {
                temperature: options.temperature ?? (options.expectJson ? 0.35 : 0.85),
                // Note: Gemini 3 counts thinking + visible output tokens toward maxOutputTokens.
                maxOutputTokens: options.maxOutputTokens ?? (options.expectJson ? 3072 : 2048),
                thinkingConfig: {
                  thinkingLevel: options.thinkingLevel ?? "minimal",
                },
                ...(options.expectJson ? { responseMimeType: "application/json" } : {}),
              },
            }),
            signal: controller.signal,
          },
        );
        clearTimeout(timeout);

        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string; thought?: boolean }> };
            }>;
          };
          const parts = json.candidates?.[0]?.content?.parts ?? [];
          const text = parts
            .filter((p) => !p.thought && typeof p.text === "string")
            .map((p) => p.text ?? "")
            .join("")
            .trim();

          if (text) {
            return {
              text,
              meta: {
                provider: "gemini-pool",
                model,
                keySlotUsed: entry.slotLabel,
                rotationsTriggered,
                ...(rotationsTriggered > 0
                  ? { note: `Failover automático acionado após limite na chave anterior.` }
                  : {}),
              },
            };
          }
        }

        const errBody = await res.text().catch(() => "");
        lastErrorNote = `HTTP ${res.status} (${model})`;

        if (isQuotaOrTransientError(res.status, errBody)) {
          // Put this key on cooldown and immediately rotate to the next key!
          keyCooldownUntil.set(entry.key, Date.now() + QUOTA_COOLDOWN_MS);
          rotationsTriggered++;
          console.warn(
            `[ai-provider] Key ${entry.slotLabel} hit quota/limit (${res.status}); rotating to next key.`,
          );
          break; // break model loop -> move straight to next key in orderedPool
        }

        // If 404 model unavailable, try next model on same key; if 400/401/403 auth fail, rotate key
        if (res.status === 401 || res.status === 403) {
          rotationsTriggered++;
          break;
        }
      } catch (err) {
        lastErrorNote = err instanceof Error ? err.message : "Timeout/rede";
        rotationsTriggered++;
        break;
      }
    }
  }

  // 2. Fallback to Lovable AI Gateway if LOVABLE_API_KEY is available
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (lovableKey) {
    try {
      const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: options.systemPrompt },
      ];
      if (options.conversation) {
        for (const msg of options.conversation) {
          messages.push({
            role: msg.role === "model" ? "assistant" : "user",
            content: msg.text,
          });
        }
      }
      messages.push({ role: "user", content: options.userPrompt });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 22_000);
      const res = await fetch(LOVABLE_AI_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${lovableKey}`,
        },
        body: JSON.stringify({
          model: LOVABLE_AI_MODEL,
          temperature: options.temperature ?? (options.expectJson ? 0.35 : 0.75),
          max_tokens: options.maxOutputTokens ?? (options.expectJson ? 1600 : 900),
          ...(options.expectJson ? { response_format: { type: "json_object" } } : {}),
          messages,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            text,
            meta: {
              provider: "lovable-ai",
              model: LOVABLE_AI_MODEL,
              keySlotUsed: "Lovable AI Gateway",
              rotationsTriggered,
              ...(pool.length > 0 ? { note: `Fallback Lovable AI (${lastErrorNote})` } : {}),
            },
          };
        }
      }
    } catch (err) {
      console.error("[ai-provider] Lovable AI fallback failed:", err);
    }
  }

  return null;
}

export function extractJsonFromAiText(raw: string): unknown {
  const cleaned = raw.trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Could not extract JSON from AI response");
  }
}

export interface KeyProbeStatus {
  slotLabel: string;
  source: "client" | "server-env";
  status: "online" | "rate-limited" | "error";
  httpStatus: number | null;
  model: string;
  latencyMs: number;
  detail: string;
}

export async function probeAiKeyPool(clientKeys?: string[]): Promise<{
  keys: KeyProbeStatus[];
  lovableGatewayConfigured: boolean;
}> {
  const pool = collectKeyPool(clientKeys);
  const results: KeyProbeStatus[] = [];

  for (const entry of pool) {
    const started = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      const res = await fetch(
        `${GEMINI_API_BASE}/${GEMINI_MODELS[0]}:generateContent?key=${encodeURIComponent(entry.key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Responda apenas OK" }] }],
            generationConfig: {
              maxOutputTokens: 16,
              thinkingConfig: { thinkingLevel: "minimal" },
            },
          }),
          signal: controller.signal,
        },
      );
      clearTimeout(timeout);
      const latencyMs = Date.now() - started;

      if (res.ok) {
        keyCooldownUntil.delete(entry.key);
        results.push({
          slotLabel: entry.slotLabel,
          source: entry.source,
          status: "online",
          httpStatus: res.status,
          model: GEMINI_MODELS[0],
          latencyMs,
          detail: "Operacional e pronta para rotação",
        });
      } else {
        const body = await res.text().catch(() => "");
        const limited = isQuotaOrTransientError(res.status, body);
        if (limited) {
          keyCooldownUntil.set(entry.key, Date.now() + QUOTA_COOLDOWN_MS);
        }
        results.push({
          slotLabel: entry.slotLabel,
          source: entry.source,
          status: limited ? "rate-limited" : "error",
          httpStatus: res.status,
          model: GEMINI_MODELS[0],
          latencyMs,
          detail: limited
            ? "Limite/cota atingida — failover pulará para a próxima chave"
            : `HTTP ${res.status}`,
        });
      }
    } catch (err) {
      results.push({
        slotLabel: entry.slotLabel,
        source: entry.source,
        status: "error",
        httpStatus: null,
        model: GEMINI_MODELS[0],
        latencyMs: Date.now() - started,
        detail: err instanceof Error ? err.message : "Erro de rede",
      });
    }
  }

  return {
    keys: results,
    lovableGatewayConfigured: Boolean(process.env["LOVABLE_API_KEY"]),
  };
}
