import { getSupabaseClient } from '@/lib/supabase/client';
import { toPlayerProfile, type Placement, type PlayerProfile } from '@/types/player';

export const INITIAL_PLAYER_POINTS = 10000;
const LOCAL_FALLBACK_STORAGE_KEY = 'jansou_local_player_fallback';

export type PersistenceSource = 'supabase' | 'local-fallback';

export interface PlayerLoadResult {
  readonly player: PlayerProfile;
  readonly source: PersistenceSource;
}

export interface RecordGameResultInput {
  readonly placement: Placement;
  readonly netPointsDelta: number;
  readonly chipDelta: number;
}

function createDefaultLocalProfile(guestId: string): PlayerProfile {
  const now = new Date().toISOString();
  return {
    id: guestId,
    displayName: 'ゲスト',
    points: INITIAL_PLAYER_POINTS,
    chips: 0,
    gamesPlayed: 0,
    rankCounts: {
      first: 0,
      second: 0,
      third: 0,
      fourth: 0,
    },
    totalPtDiff: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function readLocalFallback(guestId: string): PlayerProfile {
  if (typeof window === 'undefined') {
    return createDefaultLocalProfile(guestId);
  }
  const raw = window.localStorage.getItem(LOCAL_FALLBACK_STORAGE_KEY);
  if (!raw) {
    const initial = createDefaultLocalProfile(guestId);
    window.localStorage.setItem(LOCAL_FALLBACK_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (parsed && typeof parsed.points === 'number' && parsed.id === guestId) {
      return parsed;
    }
  } catch {
    // 破損時は初期化
  }
  const initial = createDefaultLocalProfile(guestId);
  window.localStorage.setItem(LOCAL_FALLBACK_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalFallback(profile: PlayerProfile): PlayerProfile {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_FALLBACK_STORAGE_KEY, JSON.stringify(profile));
  }
  return profile;
}

/**
 * ゲストUUIDに紐づくプレイヤー情報をSupabaseから取得し、未登録であれば初期所持金 10,000pt で作成する。
 */
export async function fetchOrCreateGuestPlayer(guestId: string): Promise<PlayerLoadResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      player: readLocalFallback(guestId),
      source: 'local-fallback',
    };
  }

  const { data: existing, error: selectError } = await supabase
    .from('players')
    .select('*')
    .eq('id', guestId)
    .maybeSingle();

  if (selectError) {
    throw new Error(`プレイヤー情報の取得に失敗しました: ${selectError.message}`);
  }

  if (existing) {
    return {
      player: toPlayerProfile(existing),
      source: 'supabase',
    };
  }

  const { data: created, error: insertError } = await supabase
    .from('players')
    .insert({
      id: guestId,
      display_name: 'ゲスト',
      points: INITIAL_PLAYER_POINTS,
      chips: 0,
    })
    .select('*')
    .single();

  if (insertError) {
    throw new Error(`新規プレイヤー作成に失敗しました: ${insertError.message}`);
  }

  return {
    player: toPlayerProfile(created),
    source: 'supabase',
  };
}

/**
 * 所持ポイントを指定値に更新する（バイト画面など）。
 */
export async function updatePlayerPoints(guestId: string, nextPoints: number): Promise<PlayerLoadResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocalFallback(guestId);
    const updated: PlayerProfile = {
      ...current,
      points: nextPoints,
      updatedAt: new Date().toISOString(),
    };
    return {
      player: writeLocalFallback(updated),
      source: 'local-fallback',
    };
  }

  const { data, error } = await supabase
    .from('players')
    .update({ points: nextPoints })
    .eq('id', guestId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`所持ptの更新に失敗しました: ${error.message}`);
  }

  return {
    player: toPlayerProfile(data),
    source: 'supabase',
  };
}

/**
 * 半荘終了時の精算結果を反映し、所持pt・チップ・着順戦績を保存する。
 */
export async function recordGameResult(
  guestId: string,
  input: RecordGameResultInput,
): Promise<PlayerLoadResult> {
  const { player: current, source } = await fetchOrCreateGuestPlayer(guestId);

  const nextPoints = current.points + input.netPointsDelta;
  const nextChips = current.chips + input.chipDelta;
  const nextGamesPlayed = current.gamesPlayed + 1;
  const nextTotalPtDiff = current.totalPtDiff + input.netPointsDelta;
  const nextRanks = {
    first: current.rankCounts.first + (input.placement === 1 ? 1 : 0),
    second: current.rankCounts.second + (input.placement === 2 ? 1 : 0),
    third: current.rankCounts.third + (input.placement === 3 ? 1 : 0),
    fourth: current.rankCounts.fourth + (input.placement === 4 ? 1 : 0),
  };

  if (source === 'local-fallback') {
    const updated: PlayerProfile = {
      ...current,
      points: nextPoints,
      chips: nextChips,
      gamesPlayed: nextGamesPlayed,
      rankCounts: nextRanks,
      totalPtDiff: nextTotalPtDiff,
      updatedAt: new Date().toISOString(),
    };
    return {
      player: writeLocalFallback(updated),
      source: 'local-fallback',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabaseクライアントが初期化されていません');
  }

  const { data, error } = await supabase
    .from('players')
    .update({
      points: nextPoints,
      chips: nextChips,
      games_played: nextGamesPlayed,
      first_place_count: nextRanks.first,
      second_place_count: nextRanks.second,
      third_place_count: nextRanks.third,
      fourth_place_count: nextRanks.fourth,
      total_pt_diff: nextTotalPtDiff,
    })
    .eq('id', guestId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`対局結果の保存に失敗しました: ${error.message}`);
  }

  return {
    player: toPlayerProfile(data),
    source: 'supabase',
  };
}
