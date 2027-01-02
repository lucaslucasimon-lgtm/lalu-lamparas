import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedAdmin: SupabaseClient | null = null;

export interface WebWebhookServerStatus {
  hasSupabaseUrl: boolean;
  hasServiceRole: boolean;
  hasWebhookToken: boolean;
  configured: boolean;
}

export function getWebWebhookServerStatus(): WebWebhookServerStatus {
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const hasWebhookToken = Boolean(process.env.LALU_WEB_WEBHOOK_TOKEN);
  return {
    hasSupabaseUrl,
    hasServiceRole,
    hasWebhookToken,
    configured: hasSupabaseUrl && hasServiceRole,
  };
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  if (!cachedAdmin) {
    cachedAdmin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdmin;
}
