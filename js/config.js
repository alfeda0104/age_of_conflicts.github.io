/**
 * Configuration Supabase — Age of Conflicts (100% Gratuit - Free Tier)
 *
 * Remplacez SUPABASE_URL et SUPABASE_ANON_KEY par les identifiants de votre projet
 * Supabase (Settings -> API) pour que tous les joueurs de votre site GitHub Pages
 * se connectent automatiquement au même monde multijoueur.
 */

export const DEFAULT_SUPABASE_URL = 'https://pjxgdkisvtdyygvmkjeq.supabase.co/rest/v1/';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_XNAipYqrzNV8fkSYIh4Y4A_lUmVID7Q';

const STORAGE_URL_KEY = 'aoc_supabase_url';
const STORAGE_KEY_KEY = 'aoc_supabase_anon_key';

export function getSupabaseConfig() {
  const url = (DEFAULT_SUPABASE_URL || localStorage.getItem(STORAGE_URL_KEY) || '').trim();
  const key = (DEFAULT_SUPABASE_ANON_KEY || localStorage.getItem(STORAGE_KEY_KEY) || '').trim();
  const isConfigured = Boolean(
    url &&
    key &&
    url.startsWith('https://') &&
    !url.includes('abcdxyz') &&
    !key.includes('...')
  );
  return { url, key, isConfigured };
}

export function saveSupabaseConfig(url, key) {
  localStorage.setItem(STORAGE_URL_KEY, url.trim());
  localStorage.setItem(STORAGE_KEY_KEY, key.trim());
}

export function clearSupabaseConfig() {
  localStorage.removeItem(STORAGE_URL_KEY);
  localStorage.removeItem(STORAGE_KEY_KEY);
}
