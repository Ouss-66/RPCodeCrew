import { createClient } from "@/lib/supabase/server";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Per-user sliding/fixed-window rate limiter backed by Supabase PostgreSQL (`ai_rate_limits`).
 * Falls back gracefully if DB check encounters a transient issue without bypassing auth.
 */
export async function checkAiRateLimit(
  userId: string,
  endpoint: string,
  maxRequestsPerMinute = 20
): Promise<RateLimitResult> {
  const supabase = await createClient();
  const now = new Date();
  const windowStart = new Date(
    Math.floor(now.getTime() / 60_000) * 60_000
  ).toISOString();
  const retryAfterSeconds = Math.max(
    1,
    60 - Math.floor((now.getTime() % 60_000) / 1000)
  );

  const { data: existing, error: selectError } = await supabase
    .from("ai_rate_limits")
    .select("id, request_count")
    .eq("user_id", userId)
    .eq("endpoint", endpoint)
    .eq("window_start", windowStart)
    .maybeSingle();

  if (selectError) {
    console.error("Rate limit select error:", selectError.message);
    return { allowed: true, remaining: maxRequestsPerMinute, retryAfterSeconds: 0 };
  }

  if (!existing) {
    await supabase.from("ai_rate_limits").insert({
      user_id: userId,
      endpoint,
      window_start: windowStart,
      request_count: 1,
    });
    return {
      allowed: true,
      remaining: maxRequestsPerMinute - 1,
      retryAfterSeconds: 0,
    };
  }

  if (existing.request_count >= maxRequestsPerMinute) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  await supabase
    .from("ai_rate_limits")
    .update({ request_count: existing.request_count + 1 })
    .eq("id", existing.id)
    .eq("user_id", userId);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequestsPerMinute - (existing.request_count + 1)),
    retryAfterSeconds: 0,
  };
}
