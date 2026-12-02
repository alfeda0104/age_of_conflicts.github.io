/**
 * Client Supabase temps réel pour Age of Conflicts
 */
import { getSupabaseConfig } from './config.js';

let client = null;
let realtimeChannel = null;

export function initSupabase() {
  const { url, key, isConfigured } = getSupabaseConfig();
  if (!isConfigured || !window.supabase) {
    client = null;
    return null;
  }
  client = window.supabase.createClient(url, key, {
    realtime: { params: { eventsPerSecond: 10 } }
  });
  return client;
}

export function getClient() {
  return client;
}

function assertClient() {
  if (!client) {
    throw new Error('Serveur Supabase non configuré. Ouvrez les paramètres pour saisir vos identifiants.');
  }
  return client;
}

export async function fetchWorldState() {
  const sb = assertClient();
  const [playersRes, terrRes, dipRes, logsRes] = await Promise.all([
    sb.from('players').select('id,username,country_name,color,flag_emoji,energy,food,materials,gold,alliance_id,last_tick_at,last_seen_at,created_at'),
    sb.from('territories').select('*'),
    sb.from('diplomacy').select('*'),
    sb.from('war_logs').select('*').order('created_at', { ascending: false }).limit(60)
  ]);

  if (playersRes.error) throw playersRes.error;
  if (terrRes.error) throw terrRes.error;
  if (dipRes.error) throw dipRes.error;
  if (logsRes.error) throw logsRes.error;

  return {
    players: playersRes.data || [],
    territories: terrRes.data || [],
    diplomacy: dipRes.data || [],
    warLogs: logsRes.data || []
  };
}

export async function claimCountry({ username, pin, territoryId, countryName, color, flag }) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_claim_country', {
    p_username: username,
    p_pin: pin || '0000',
    p_territory_id: territoryId,
    p_country_name: countryName || null,
    p_color: color,
    p_flag: flag
  });
  if (error) throw error;
  return data;
}

export async function syncResources(playerId) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_sync_resources', { p_player_id: playerId });
  if (error) throw error;
  return data;
}

export async function buildStructure(playerId, territoryId, building) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_build', {
    p_player_id: playerId,
    p_territory_id: territoryId,
    p_building: building
  });
  if (error) throw error;
  return data;
}

export async function recruitTroops(playerId, territoryId, amount) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_recruit', {
    p_player_id: playerId,
    p_territory_id: territoryId,
    p_amount: amount
  });
  if (error) throw error;
  return data;
}

export async function moveTroops(playerId, fromId, toId, amount) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_move_troops', {
    p_player_id: playerId,
    p_from_id: fromId,
    p_to_id: toId,
    p_amount: amount
  });
  if (error) throw error;
  return data;
}

export async function attackTerritory(playerId, fromId, toId, amount) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_attack', {
    p_player_id: playerId,
    p_from_id: fromId,
    p_to_id: toId,
    p_amount: amount
  });
  if (error) throw error;
  return data;
}

export async function sendDiplomacyAction(playerId, targetId, action) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_diplomacy', {
    p_player_id: playerId,
    p_target_id: targetId,
    p_action: action
  });
  if (error) throw error;
  return data;
}

export async function sendTrade(playerId, targetId, resource, amount) {
  const sb = assertClient();
  const { data, error } = await sb.rpc('rpc_send_trade', {
    p_player_id: playerId,
    p_target_id: targetId,
    p_resource: resource,
    p_amount: amount
  });
  if (error) throw error;
  return data;
}

export async function fetchMessages(channel, limit = 80) {
  const sb = assertClient();
  const { data, error } = await sb
    .from('messages')
    .select('*')
    .eq('channel', channel)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).reverse();
}

export async function sendChatMessage({ channel, senderId, senderName, countryName, countryColor, content }) {
  const sb = assertClient();
  const { error } = await sb.from('messages').insert({
    channel,
    sender_id: senderId,
    sender_name: senderName,
    country_name: countryName,
    country_color: countryColor,
    content
  });
  if (error) throw error;
}

export function subscribeWorldRealtime(handlers) {
  const sb = assertClient();
  if (realtimeChannel) {
    sb.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  realtimeChannel = sb
    .channel('aoc-world-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'territories' }, (payload) => {
      handlers.onTerritoryChange?.(payload);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, (payload) => {
      handlers.onPlayerChange?.(payload);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'diplomacy' }, (payload) => {
      handlers.onDiplomacyChange?.(payload);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'war_logs' }, (payload) => {
      handlers.onWarLogInsert?.(payload.new);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      handlers.onMessageInsert?.(payload.new);
    })
    .subscribe((status) => {
      handlers.onConnectionStatus?.(status);
    });

  return realtimeChannel;
}
