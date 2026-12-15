import type { PlayerRow } from './database';

/** 4人麻雀の着順 */
export type Placement = 1 | 2 | 3 | 4;

/** 着順ごとの回数集計 */
export interface RankCounts {
  readonly first: number;
  readonly second: number;
  readonly third: number;
  readonly fourth: number;
}

/** アプリケーション内部で扱うプレイヤー情報（ドメインモデル） */
export interface PlayerProfile {
  readonly id: string;
  readonly displayName: string;
  readonly points: number;
  readonly chips: number;
  readonly gamesPlayed: number;
  readonly rankCounts: RankCounts;
  readonly totalPtDiff: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * DBの `players` レコードをドメインモデル `PlayerProfile` へ変換する。
 */
export function toPlayerProfile(row: PlayerRow): PlayerProfile {
  return {
    id: row.id,
    displayName: row.display_name,
    points: row.points,
    chips: row.chips,
    gamesPlayed: row.games_played,
    rankCounts: {
      first: row.first_place_count,
      second: row.second_place_count,
      third: row.third_place_count,
      fourth: row.fourth_place_count,
    },
    totalPtDiff: row.total_pt_diff,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
