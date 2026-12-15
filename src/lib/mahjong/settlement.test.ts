import { describe, expect, it } from 'vitest';
import { MAHJONG_RULES } from './rules';
import { calculateTableSettlement } from './settlement';
import type { TablePlayerInput } from '@/types/game';

describe('calculateTableSettlement', () => {
  it('Aルール（テンピン）で1着〜4着のウマ・オカ・場代・トップ賞・チップを正しく精算する', () => {
    const players: TablePlayerInput[] = [
      { id: 'p1', name: '自分', seatIndex: 0, finalScore: 38000, chipDelta: 2 },
      { id: 'p2', name: 'CPU1', seatIndex: 1, finalScore: 28000, chipDelta: 0 },
      { id: 'p3', name: 'CPU2', seatIndex: 2, finalScore: 20000, chipDelta: -1 },
      { id: 'p4', name: 'CPU3', seatIndex: 3, finalScore: 14000, chipDelta: -1 },
    ];

    const results = calculateTableSettlement(players, MAHJONG_RULES.A);

    // 1着: (38000-30000)/1000 = +8, オカ +20, ウマ +20 => +48pt => +4800pt
    // チップ +2 * 500 = +1000pt, 場代 -600pt, トップ賞 -200pt => +5000pt
    expect(results[0]).toMatchObject({
      id: 'p1',
      placement: 1,
      rawDiffPt: 8,
      okaPt: 20,
      umaPt: 20,
      totalRulePt: 48,
      scorePoints: 4800,
      chipPoints: 1000,
      gameFeePaid: 600,
      topPrizeFeePaid: 200,
      netPointsDelta: 5000,
    });

    // 2着: (28000-30000)/1000 = -2, オカ 0, ウマ +10 => +8pt => +800pt, 場代 -600 => +200pt
    expect(results[1]).toMatchObject({
      id: 'p2',
      placement: 2,
      totalRulePt: 8,
      scorePoints: 800,
      topPrizeFeePaid: 0,
      netPointsDelta: 200,
    });

    // 3着: -10 + (-10) = -20pt => -2000pt, チップ -500, 場代 -600 => -3100pt
    expect(results[2]).toMatchObject({
      id: 'p3',
      placement: 3,
      totalRulePt: -20,
      netPointsDelta: -3100,
    });

    // 4着: -16 + (-20) = -36pt => -3600pt, チップ -500, 場代 -600 => -4700pt
    expect(results[3]).toMatchObject({
      id: 'p4',
      placement: 4,
      totalRulePt: -36,
      netPointsDelta: -4700,
    });

    // 場代・トップ賞を除いたスコアpt合計は0になる
    const sumTotalRulePt = results.reduce((acc, r) => acc + r.totalRulePt, 0);
    expect(sumTotalRulePt).toBe(0);
  });

  it('Bルール（テンゴ）でレート・ウマ・場代・チップ単価が正しく適用される', () => {
    const players: TablePlayerInput[] = [
      { id: 'p1', name: '自分', seatIndex: 1, finalScore: 32000, chipDelta: 1 },
      { id: 'p2', name: 'CPU1', seatIndex: 0, finalScore: 26000, chipDelta: 0 },
      { id: 'p3', name: 'CPU2', seatIndex: 2, finalScore: 24000, chipDelta: 0 },
      { id: 'p4', name: 'CPU3', seatIndex: 3, finalScore: 18000, chipDelta: -1 },
    ];

    const results = calculateTableSettlement(players, MAHJONG_RULES.B);

    // 1着: +2 + 20(オカ) + 10(ウマ) = +32pt => *50 = +1600pt, チップ +100, 場代 -400, トップ賞 -100 => +1200pt
    expect(results[0]).toMatchObject({
      id: 'p1',
      placement: 1,
      totalRulePt: 32,
      scorePoints: 1600,
      chipPoints: 100,
      gameFeePaid: 400,
      topPrizeFeePaid: 100,
      netPointsDelta: 1200,
    });

    // 4着: -12 - 10 = -22pt => -1100pt, チップ -100, 場代 -400 => -1600pt
    expect(results[3]).toMatchObject({
      id: 'p4',
      placement: 4,
      totalRulePt: -22,
      netPointsDelta: -1600,
    });
  });

  it('同点の場合は起家に近い席順（seatIndexが小さい方）を上位とする', () => {
    const players: TablePlayerInput[] = [
      { id: 'p-south', name: '南家', seatIndex: 1, finalScore: 25000, chipDelta: 0 },
      { id: 'p-east', name: '東家', seatIndex: 0, finalScore: 25000, chipDelta: 0 },
      { id: 'p-north', name: '北家', seatIndex: 3, finalScore: 25000, chipDelta: 0 },
      { id: 'p-west', name: '西家', seatIndex: 2, finalScore: 25000, chipDelta: 0 },
    ];

    const results = calculateTableSettlement(players, MAHJONG_RULES.A);
    expect(results.map((r) => r.id)).toEqual(['p-east', 'p-south', 'p-west', 'p-north']);
    expect(results.map((r) => r.placement)).toEqual([1, 2, 3, 4]);
  });

  it('4人以外の配列を渡した場合はエラーを投げる', () => {
    const players: TablePlayerInput[] = [
      { id: 'p1', name: '自分', seatIndex: 0, finalScore: 25000, chipDelta: 0 },
    ];

    expect(() => calculateTableSettlement(players, MAHJONG_RULES.A)).toThrow();
  });
});
