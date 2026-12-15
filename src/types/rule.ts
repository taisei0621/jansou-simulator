/** 雀荘のルール種別 */
export type RuleId = 'A' | 'B';

/** 雀荘ルール設定 */
export interface MahjongRule {
  readonly id: RuleId;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly startingScore: number;
  readonly returnScore: number;
  readonly uma: readonly [number, number]; // [1位/4位ウマ, 2位/3位ウマ]
  readonly ratePerPt: number;              // 1ptあたりの換算pt
  readonly gameFee: number;                // 1半荘の場代（全員）
  readonly topPrizeFee: number;            // トップ賞（1着のみ追加支払い）
  readonly chipValue: number;              // チップ1枚あたりのpt
  readonly minimumEntryPoints: number;     // 対局参加に必要な最低所持pt
}

/** 卓上ドリンクメニュー */
export interface DrinkOption {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly tagline: string;
}
