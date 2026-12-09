import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { UserRole } from '../types';

const envSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envSupabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  '';

function createConfiguredClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured = Boolean(envSupabaseUrl && envSupabasePublishableKey);

export let supabase: SupabaseClient | null = isSupabaseConfigured
  ? createConfiguredClient(envSupabaseUrl, envSupabasePublishableKey)
  : null;

let runtimeConfigPromise: Promise<SupabaseClient | null> | null = null;

export async function ensureSupabaseClient(): Promise<SupabaseClient | null> {
  if (supabase) return supabase;
  if (runtimeConfigPromise) return runtimeConfigPromise;

  runtimeConfigPromise = (async () => {
    try {
      const res = await fetch('/api/supabase/config', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = (await res.json()) as { configured?: boolean; url?: string; publishableKey?: string };
      const url = data.url?.trim() || '';
      const key = data.publishableKey?.trim() || '';
      if (url && key) {
        supabase = createConfiguredClient(url, key);
        isSupabaseConfigured = true;
        return supabase;
      }
      return null;
    } catch {
      return null;
    } finally {
      runtimeConfigPromise = null;
    }
  })();

  return runtimeConfigPromise;
}

export interface SupabaseUserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  area: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface SupabaseSignInRecord {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  phone: string | null;
  area: string | null;
  role: UserRole;
  auth_action: 'sign_in' | 'sign_up';
  signed_in_at: string;
}

export interface AuthSubmissionPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  area: string;
  role: UserRole;
}

export interface AuthActionResult {
  ok: boolean;
  user?: User | null;
  profile?: SupabaseUserProfile | null;
  needsEmailVerification?: boolean;
  missingTables?: boolean;
  message?: string;
  error?: string;
}

export const SUPABASE_SCHEMA_SQL = `-- Run once in Supabase Dashboard -> SQL Editor (Project: xvifwirrodkkenfwwxwp)
create extension if not exists pgcrypto;

create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  area text default 'Kondhwa',
  role text not null default 'patient',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sign_in_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text not null,
  full_name text not null,
  phone text,
  area text,
  role text not null default 'patient',
  auth_action text not null check (auth_action in ('sign_in', 'sign_up')),
  signed_in_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
alter table public.sign_in_records enable row level security;

drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile" on public.user_profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile" on public.user_profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile" on public.user_profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can view own sign-in records" on public.sign_in_records;
create policy "Users can view own sign-in records" on public.sign_in_records for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own sign-in records" on public.sign_in_records;
create policy "Users can insert own sign-in records" on public.sign_in_records for insert to authenticated with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_full_name text; v_phone text; v_area text; v_role text;
begin
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
  v_phone := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
  v_area := coalesce(nullif(trim(new.raw_user_meta_data ->> 'area'), ''), 'Kondhwa');
  v_role := coalesce(nullif(trim(new.raw_user_meta_data ->> 'role'), ''), 'patient');

  insert into public.user_profiles (id, email, full_name, phone, area, role)
  values (new.id, new.email, v_full_name, v_phone, v_area, v_role)
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        phone = coalesce(excluded.phone, public.user_profiles.phone),
        area = coalesce(excluded.area, public.user_profiles.area),
        role = excluded.role,
        updated_at = now();

  insert into public.sign_in_records (user_id, email, full_name, phone, area, role, auth_action)
  values (new.id, new.email, v_full_name, v_phone, v_area, v_role, 'sign_up');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();`;

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === 'PGRST205' || (error.message ?? '').includes('schema cache');
}

async function persistUserSignInTables(
  client: SupabaseClient,
  user: User,
  payload: Pick<AuthSubmissionPayload, 'fullName' | 'phone' | 'area' | 'role'>,
  authAction: 'sign_in' | 'sign_up'
): Promise<{ profile: SupabaseUserProfile | null; missingTables: boolean; tableWarning?: string }> {
  const email = user.email || '';
  const cleanName = payload.fullName.trim() || (user.user_metadata?.full_name as string) || email.split('@')[0];
  const cleanPhone = payload.phone.trim() || (user.user_metadata?.phone as string) || null;
  const cleanArea = payload.area.trim() || (user.user_metadata?.area as string) || 'Kondhwa';
  const cleanRole: UserRole = payload.role || (user.user_metadata?.role as UserRole) || 'patient';

  const { data: profileData, error: profileErr } = await client
    .from('user_profiles')
    .upsert(
      {
        id: user.id,
        email,
        full_name: cleanName,
        phone: cleanPhone,
        area: cleanArea,
        role: cleanRole,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .maybeSingle();

  if (profileErr) {
    return {
      profile: null,
      missingTables: isMissingTableError(profileErr),
      tableWarning: profileErr.message,
    };
  }

  const { error: recordErr } = await client.from('sign_in_records').insert({
    user_id: user.id,
    email,
    full_name: cleanName,
    phone: cleanPhone,
    area: cleanArea,
    role: cleanRole,
    auth_action: authAction,
  });

  if (recordErr && isMissingTableError(recordErr)) {
    return {
      profile: (profileData as SupabaseUserProfile | null) ?? null,
      missingTables: true,
      tableWarning: recordErr.message,
    };
  }

  return {
    profile: (profileData as SupabaseUserProfile | null) ?? null,
    missingTables: false,
  };
}

export async function signUpWithSupabase(payload: AuthSubmissionPayload): Promise<AuthActionResult> {
  const client = await ensureSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase environment variables are not configured.' };
  }

  const email = payload.email.trim().toLowerCase();
  const fullName = payload.fullName.trim();
  const phone = payload.phone.trim();
  const area = payload.area.trim() || 'Kondhwa';

  const { data, error } = await client.auth.signUp({
    email,
    password: payload.password,
    options: {
      data: {
        full_name: fullName,
        phone,
        area,
        role: payload.role,
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const user = data.user;
  if (!user) {
    return { ok: false, error: 'Registration did not return a user record.' };
  }

  // If Supabase returned an active session immediately, upsert tables directly
  if (data.session) {
    const tableResult = await persistUserSignInTables(
      client,
      user,
      { fullName, phone, area, role: payload.role },
      'sign_up'
    );
    return {
      ok: true,
      user,
      profile: tableResult.profile,
      missingTables: tableResult.missingTables,
      message: tableResult.missingTables
        ? 'Account created in Supabase Auth. Run the SQL schema below in Supabase SQL Editor so profile rows appear in your tables.'
        : 'Account created and saved to your Supabase tables!',
    };
  }

  return {
    ok: true,
    user,
    needsEmailVerification: true,
    message:
      'Account registered in Supabase Auth! Check your inbox to confirm your email, then sign in so your session saves to user_profiles and sign_in_records.',
  };
}

export async function signInWithSupabase(payload: AuthSubmissionPayload): Promise<AuthActionResult> {
  const client = await ensureSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase environment variables are not configured.' };
  }

  const email = payload.email.trim().toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: payload.password,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const user = data.user;
  if (!user) {
    return { ok: false, error: 'Sign-in did not return an authenticated user.' };
  }

  // Update metadata if the user supplied name/phone/area in the sign-in form
  if (payload.fullName.trim() || payload.phone.trim()) {
    await client.auth.updateUser({
      data: {
        full_name: payload.fullName.trim() || user.user_metadata?.full_name,
        phone: payload.phone.trim() || user.user_metadata?.phone,
        area: payload.area.trim() || user.user_metadata?.area,
        role: payload.role,
      },
    });
  }

  const tableResult = await persistUserSignInTables(
    client,
    user,
    {
      fullName: payload.fullName,
      phone: payload.phone,
      area: payload.area,
      role: payload.role,
    },
    'sign_in'
  );

  return {
    ok: true,
    user,
    profile: tableResult.profile,
    missingTables: tableResult.missingTables,
    message: tableResult.missingTables
      ? 'Signed in with Supabase Auth! Please run the SQL setup in Supabase SQL Editor to store rows in user_profiles & sign_in_records.'
      : 'Signed in and stored your details in Supabase tables!',
  };
}

export async function fetchCurrentUserProfile(userId: string): Promise<{
  profile: SupabaseUserProfile | null;
  missingTables: boolean;
}> {
  const client = await ensureSupabaseClient();
  if (!client) return { profile: null, missingTables: false };
  const { data, error } = await client
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { profile: null, missingTables: isMissingTableError(error) };
  }
  return { profile: (data as SupabaseUserProfile | null) ?? null, missingTables: false };
}

export async function fetchRecentSignInRecords(userId: string): Promise<SupabaseSignInRecord[]> {
  const client = await ensureSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('sign_in_records')
    .select('*')
    .eq('user_id', userId)
    .order('signed_in_at', { ascending: false })
    .limit(10);

  if (error || !data) return [];
  return data as SupabaseSignInRecord[];
}

export type SupabaseDiagnosticOverallStatus =
  | 'connected'
  | 'missing_env'
  | 'invalid_url'
  | 'invalid_key'
  | 'missing_tables'
  | 'unreachable';

export interface SupabaseDiagnosticsReport {
  checkedAt: string;
  overallStatus: SupabaseDiagnosticOverallStatus;
  env: {
    urlConfigured: boolean;
    keyConfigured: boolean;
    urlSource: string | null;
    keySource: string | null;
    urlHost: string | null;
    keyFormat: 'publishable' | 'jwt-anon' | 'unknown' | 'missing';
  };
  auth: {
    status: 'ok' | 'invalid_key' | 'error' | 'skipped';
    httpStatus?: number;
    latencyMs?: number;
    message: string;
  };
  database: {
    status: 'ready' | 'missing_tables' | 'invalid_key' | 'error' | 'skipped';
    latencyMs?: number;
    tables: {
      user_profiles: 'ready' | 'missing' | 'invalid_key' | 'error' | 'skipped';
      sign_in_records: 'ready' | 'missing' | 'invalid_key' | 'error' | 'skipped';
    };
    message: string;
  };
  clientSdk: {
    initialized: boolean;
    hasActiveSession: boolean;
    sessionEmail: string | null;
  };
}

export async function runSupabaseDiagnostics(): Promise<SupabaseDiagnosticsReport> {
  const res = await fetch('/api/supabase/diagnostics', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Diagnostics endpoint returned HTTP ${res.status}`);
  }
  const serverReport = (await res.json()) as Omit<SupabaseDiagnosticsReport, 'clientSdk'>;

  const client = await ensureSupabaseClient();
  let hasActiveSession = false;
  let sessionEmail: string | null = null;
  if (client) {
    try {
      const { data } = await client.auth.getSession();
      hasActiveSession = Boolean(data.session?.user);
      sessionEmail = data.session?.user?.email ?? null;
    } catch {
      hasActiveSession = false;
    }
  }

  return {
    ...serverReport,
    clientSdk: {
      initialized: Boolean(client),
      hasActiveSession,
      sessionEmail,
    },
  };
}
