import type { Placement } from './player';

/** CPUの強さランク */
export type CpuStrength = 'weak' | 'normal' | 'strong' | 'pro';

/** CPUキャラクター定義 */
export interface CpuProfile {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly strength: CpuStrength;
  readonly strengthLabel: string;
  readonly avatarEmoji: string;
  readonly catchphrase: string;
}

/** 卓上のプレイヤー入力（精算計算用） */
export interface TablePlayerInput {
  readonly id: string;
  readonly name: string;
  readonly seatIndex: 0 | 1 | 2 | 3; // 0: 東(起家), 1: 南, 2: 西, 3: 北
  readonly finalScore: number;       // 終局時の持ち点（例: 32500）
  readonly chipDelta: number;        // チップ増減枚数（例: +2, -1）
}

/** 1人分の半荘精算結果 */
export interface PlayerSettlement {
  readonly id: string;
  readonly name: string;
  readonly seatIndex: 0 | 1 | 2 | 3;
  readonly placement: Placement;
  readonly finalScore: number;
  readonly rawDiffPt: number;        // 素点差（30,000点返し基準）
  readonly okaPt: number;            // オカ
  readonly umaPt: number;            // ウマ
  readonly totalRulePt: number;      // 素点+オカ+ウマ
  readonly scorePoints: number;      // レート換算後のpt収支
  readonly chipDelta: number;        // チップ増減枚数
  readonly chipPoints: number;       // チップ収支pt
  readonly gameFeePaid: number;      // 場代
  readonly topPrizeFeePaid: number;  // トップ賞
  readonly netPointsDelta: number;   // 最終的な所持pt増減
}
