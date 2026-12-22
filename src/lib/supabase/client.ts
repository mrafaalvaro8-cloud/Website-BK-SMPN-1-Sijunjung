import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;

// Chainable no-op used only when env vars are missing (keeps builds and local previews alive).
function createStubClient() {
  const result = { data: null, error: null };
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'insert', 'update', 'upsert', 'delete', 'eq', 'is', 'gte', 'lte', 'order', 'limit', 'single']) {
    builder[method] = () => builder;
  }
  builder.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      signInWithOAuth: async () => ({ data: null, error: { message: 'Supabase belum dikonfigurasi' } }),
      signOut: async () => ({ error: null }),
    },
    from: () => builder,
  } as unknown as SupabaseClient;
}

export function createClient(): SupabaseClient {
  if (!_client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    _client = url && key ? createBrowserClient(url, key) : createStubClient();
  }
  return _client;
}
