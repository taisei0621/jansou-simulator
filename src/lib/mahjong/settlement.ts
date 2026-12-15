import type { PlayerSettlement, TablePlayerInput } from '@/types/game';
import type { Placement } from '@/types/player';
import type { MahjongRule } from '@/types/rule';

const PLACEMENTS: readonly Placement[] = [1, 2, 3, 4];

/**
 * 終局時の持ち点と席順（同点時は起家優先）から着順を決定し、
 * A/Bルールのウマ・オカ・場代・トップ賞・チップを含めた半荘精算を行う純粋関数。
 */
export function calculateTableSettlement(
  players: readonly TablePlayerInput[],
  rule: MahjongRule,
): readonly PlayerSettlement[] {
  if (players.length !== 4) {
    throw new Error(`精算には4人分のデータが必要です（受け取った人数: ${players.length}）`);
  }

  // 同点時は起家に近い席順（seatIndexが小さい方）を上位とする（上家取り）
  const sorted = [...players].sort((a, b) => {
    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore;
    }
    return a.seatIndex - b.seatIndex;
  });

  const okaTotalPt = ((rule.returnScore - rule.startingScore) * 4) / 1000;
  const [umaFirst, umaSecond] = rule.uma;
  const umaByPlacement: Record<Placement, number> = {
    1: umaFirst,
    2: umaSecond,
    3: -umaSecond,
    4: -umaFirst,
  };

  return sorted.map((player, index) => {
    const placement = PLACEMENTS[index];
    if (placement === undefined) {
      throw new Error(`不正な順位インデックスです: ${index}`);
    }

    const rawDiffPt = (player.finalScore - rule.returnScore) / 1000;
    const okaPt = placement === 1 ? okaTotalPt : 0;
    const umaPt = umaByPlacement[placement];
    const totalRulePt = roundToOneDecimal(rawDiffPt + okaPt + umaPt);

    const scorePoints = Math.round(totalRulePt * rule.ratePerPt);
    const chipPoints = player.chipDelta * rule.chipValue;
    const gameFeePaid = rule.gameFee;
    const topPrizeFeePaid = placement === 1 ? rule.topPrizeFee : 0;

    const netPointsDelta = scorePoints + chipPoints - gameFeePaid - topPrizeFeePaid;

    return {
      id: player.id,
      name: player.name,
      seatIndex: player.seatIndex,
      placement,
      finalScore: player.finalScore,
      rawDiffPt: roundToOneDecimal(rawDiffPt),
      okaPt,
      umaPt,
      totalRulePt,
      scorePoints,
      chipDelta: player.chipDelta,
      chipPoints,
      gameFeePaid,
      topPrizeFeePaid,
      netPointsDelta,
    };
  });
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
