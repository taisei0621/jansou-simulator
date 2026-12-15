'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Award, RefreshCw, Sparkles } from 'lucide-react';
import { DRINK_MENU, MAHJONG_RULES, pickRandomCpus } from '@/lib/mahjong/rules';
import { calculateTableSettlement } from '@/lib/mahjong/settlement';
import { getOrCreateGuestId } from '@/lib/player/guest-id';
import {
  fetchOrCreateGuestPlayer,
  recordGameResult,
  type PersistenceSource,
} from '@/lib/player/player-repository';
import type { CpuProfile, PlayerSettlement, TablePlayerInput } from '@/types/game';
import type { PlayerProfile } from '@/types/player';
import type { RuleId } from '@/types/rule';

type TablePhase = 'ready' | 'shuffling' | 'playing' | 'settled';

interface TileItem {
  readonly id: string;
  readonly label: string;
  readonly image: string;
}

const INITIAL_HAND: readonly TileItem[] = [
  { id: 'h1', label: '二萬', image: '/pai-images/man2-66-90-s.png' },
  { id: 'h2', label: '三萬', image: '/pai-images/man3-66-90-s.png' },
  { id: 'h3', label: '四萬', image: '/pai-images/man4-66-90-s.png' },
  { id: 'h4', label: '四筒', image: '/pai-images/pin4-66-90-s.png' },
  { id: 'h5', label: '赤五筒', image: '/pai-images/aka2-66-90-s.png' },
  { id: 'h6', label: '六筒', image: '/pai-images/pin6-66-90-s.png' },
  { id: 'h7', label: '三索', image: '/pai-images/sou3-66-90-s.png' },
  { id: 'h8', label: '四索', image: '/pai-images/sou4-66-90-s.png' },
  { id: 'h9', label: '赤五索', image: '/pai-images/aka3-66-90-s.png' },
  { id: 'h10', label: '七索', image: '/pai-images/sou7-66-90-s.png' },
  { id: 'h11', label: '八索', image: '/pai-images/sou8-66-90-s.png' },
  { id: 'h12', label: '發', image: '/pai-images/ji6-66-90-s.png' },
  { id: 'h13', label: '發', image: '/pai-images/ji6-66-90-s.png' },
];

const DRAW_SEQUENCE: readonly TileItem[] = [
  { id: 'd1', label: '北', image: '/pai-images/ji4-66-90-s.png' },
  { id: 'd2', label: '一萬', image: '/pai-images/man1-66-90-s.png' },
  { id: 'd3', label: '六索', image: '/pai-images/sou6-66-90-s.png' },
  { id: 'd4', label: '九索（アガリ牌）', image: '/pai-images/sou9-66-90-s.png' },
];

const DORA_TILE: TileItem = {
  id: 'dora',
  label: '五萬',
  image: '/pai-images/man5-66-90-s.png',
};

function getStrengthBadgeStyle(strength: CpuProfile['strength']): string {
  switch (strength) {
    case 'weak':
      return 'bg-emerald-800 text-emerald-200';
    case 'normal':
      return 'bg-sky-800 text-sky-200';
    case 'strong':
      return 'bg-amber-800 text-amber-200';
    case 'pro':
      return 'bg-purple-800 text-purple-200';
  }
}

export function PrototypeTable() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const ruleParam = searchParams.get('rule');
  const ruleId: RuleId = ruleParam === 'A' ? 'A' : 'B';
  const rule = MAHJONG_RULES[ruleId];

  const drinkId = searchParams.get('drink') ?? 'oolong';
  const selectedDrink = DRINK_MENU.find((d) => d.id === drinkId) ?? DRINK_MENU[0];
  const isBeginnerDeclared = searchParams.get('beginner') === '1';

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [previousPoints, setPreviousPoints] = useState<number>(0);
  const [source, setSource] = useState<PersistenceSource>('local-fallback');
  const [cpus, setCpus] = useState<readonly [CpuProfile, CpuProfile, CpuProfile] | null>(null);
  const [phase, setPhase] = useState<TablePhase>('ready');

  const [hand, setHand] = useState<readonly TileItem[]>(INITIAL_HAND);
  const [drawnTile, setDrawnTile] = useState<TileItem | null>(null);
  const [discards, setDiscards] = useState<readonly TileItem[]>([]);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [statusLog, setStatusLog] = useState<string>(
    '全自動卓の「牌を落とす・上げる」を押して半荘を開始してください。',
  );

  const [settlements, setSettlements] = useState<readonly PlayerSettlement[] | null>(null);
  const [isSavingResult, setIsSavingResult] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const guestIdRef = useRef<string | null>(null);

  useEffect(() => {
    setCpus(pickRandomCpus());

    let active = true;
    const load = async () => {
      try {
        const guestId = getOrCreateGuestId();
        guestIdRef.current = guestId;
        const result = await fetchOrCreateGuestPlayer(guestId);
        if (!active) return;
        setPlayer(result.player);
        setPreviousPoints(result.player.points);
        setSource(result.source);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'プレイヤー読み込みに失敗しました');
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const canAgari = turnIndex >= DRAW_SEQUENCE.length - 1;

  const mySettlement = useMemo(
    () => settlements?.find((s) => s.id === 'me') ?? null,
    [settlements],
  );

  const handleDropAndRaiseTiles = () => {
    setPhase('shuffling');
    setStatusLog('ガラガラ… 全自動卓が牌を混ぜて山を積み上げています…');

    window.setTimeout(() => {
      setHand(INITIAL_HAND);
      setDiscards([]);
      setTurnIndex(0);
      setDrawnTile(DRAW_SEQUENCE[0] ?? null);
      setPhase('playing');
      setStatusLog('東1局 開始！手牌またはツモ牌をクリックして打牌してください。');
    }, 900);
  };

  const handleDiscard = (tileToDiscard: TileItem, isFromDrawn: boolean) => {
    if (phase !== 'playing') return;

    const nextDiscards = [...discards, tileToDiscard];
    setDiscards(nextDiscards);

    if (!isFromDrawn && drawnTile) {
      setHand((prev) => prev.map((t) => (t.id === tileToDiscard.id ? drawnTile : t)));
    }

    const nextTurn = turnIndex + 1;
    if (nextTurn < DRAW_SEQUENCE.length) {
      const nextDrawn = DRAW_SEQUENCE[nextTurn] ?? null;
      setTurnIndex(nextTurn);
      setDrawnTile(nextDrawn);
      if (nextTurn === DRAW_SEQUENCE.length - 1) {
        setStatusLog('ツモ！タンヤオ・平和・赤2の聴牌＆アガリ牌を引き入れました！「ツモ和了」できます！');
      } else {
        setStatusLog(`${tileToDiscard.label}を打牌。CPUもテンポよく進行中…（${nextTurn + 1}巡目）`);
      }
    } else {
      void finishHanchan('tsumo');
    }
  };

  const finishHanchan = async (outcome: 'tsumo' | 'cpu-win') => {
    if (!cpus || !guestIdRef.current || !player) return;

    // 簡易1局結果から半荘終局の4人持ち点・チップを構築（総和100,000点）
    const tableInputs: TablePlayerInput[] =
      outcome === 'tsumo'
        ? [
            { id: 'me', name: 'あなた', seatIndex: 0, finalScore: 36400, chipDelta: 2 },
            { id: cpus[0].id, name: cpus[0].name, seatIndex: 1, finalScore: 27200, chipDelta: 0 },
            { id: cpus[1].id, name: cpus[1].name, seatIndex: 2, finalScore: 21400, chipDelta: -1 },
            { id: cpus[2].id, name: cpus[2].name, seatIndex: 3, finalScore: 15000, chipDelta: -1 },
          ]
        : [
            { id: 'me', name: 'あなた', seatIndex: 0, finalScore: 17500, chipDelta: -1 },
            { id: cpus[0].id, name: cpus[0].name, seatIndex: 1, finalScore: 38500, chipDelta: 2 },
            { id: cpus[1].id, name: cpus[1].name, seatIndex: 2, finalScore: 24000, chipDelta: 0 },
            { id: cpus[2].id, name: cpus[2].name, seatIndex: 3, finalScore: 20000, chipDelta: -1 },
          ];

    const calculated = calculateTableSettlement(tableInputs, rule);
    const mine = calculated.find((s) => s.id === 'me');
    if (!mine) return;

    setSettlements(calculated);
    setPhase('settled');
    setStatusLog(
      outcome === 'tsumo'
        ? 'ツモ和了！満貫 8,000点＋祝儀2枚でトップ確定！半荘精算を行います。'
        : `${cpus[0].name}に満貫をツモられました… 半荘精算を行います。`,
    );

    setIsSavingResult(true);
    try {
      setPreviousPoints(player.points);
      const saved = await recordGameResult(guestIdRef.current, {
        placement: mine.placement,
        netPointsDelta: mine.netPointsDelta,
        chipDelta: mine.chipDelta,
      });
      setPlayer(saved.player);
    } catch (err) {
      setError(err instanceof Error ? err.message : '精算結果の保存に失敗しました');
    } finally {
      setIsSavingResult(false);
    }
  };

  const handleReplay = () => {
    if (player && player.points <= 0) {
      router.push('/part-time');
      return;
    }
    setCpus(pickRandomCpus());
    setSettlements(null);
    setHand(INITIAL_HAND);
    setDrawnTile(null);
    setDiscards([]);
    setTurnIndex(0);
    setPhase('ready');
    setStatusLog('新しい半荘の準備ができました。「牌を落とす・上げる」を押してください。');
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-rose-500/50 bg-rose-950/60 p-6 text-center">
          <p className="font-bold text-rose-200">エラーが発生しました</p>
          <p className="mt-2 text-sm text-rose-100/80">{error}</p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
          >
            ロビーへ戻る
          </button>
        </div>
      </div>
    );
  }

  if (!player || !cpus) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
          <p className="mt-4 text-sm text-emerald-200">卓へ案内しています...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      {/* 上部バー */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-800 bg-emerald-950/90 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            ロビー
          </button>
          <div>
            <p className="text-sm font-extrabold text-amber-300">{rule.name}</p>
            <p className="text-[11px] text-emerald-300">{rule.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {isBeginnerDeclared && (
            <span className="rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 font-bold text-sky-200">
              🔰 点数計算サポートON
            </span>
          )}
          <span className="rounded-full border border-emerald-700 bg-emerald-900/70 px-3 py-1 font-bold text-white">
            所持: {player.points.toLocaleString()} pt
          </span>
          <span className="rounded-full bg-emerald-900 px-2.5 py-1 text-[11px] text-emerald-300">
            {source === 'supabase' ? 'Supabase連携' : 'ローカル保存'}
          </span>
        </div>
      </header>

      {/* 麻雀卓エリア */}
      <div className="rounded-3xl border-8 border-[#4a2e1b] bg-gradient-to-br from-[#0f4a31] to-[#082c1d] p-4 shadow-2xl sm:p-6">
        {/* 対面CPU（西家） */}
        <div className="mb-4 flex justify-center">
          <CpuSeatCard cpu={cpus[1]} seatLabel="西家（対面）" />
        </div>

        {/* 中段：上家CPU / 中央卓 / 下家CPU */}
        <div className="grid items-center gap-4 lg:grid-cols-[200px_1fr_200px]">
          <CpuSeatCard cpu={cpus[2]} seatLabel="北家（上家）" />

          {/* 中央：全自動卓コントロール & 河 */}
          <div className="rounded-2xl border border-emerald-700/60 bg-emerald-950/60 p-4 text-center shadow-inner">
            <div className="mb-3 flex flex-wrap items-center justify-center gap-3 text-xs text-emerald-200">
              <span className="rounded-md bg-emerald-900 px-2.5 py-1 font-bold text-amber-300">
                東1局 0本場
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-900 px-2.5 py-1">
                <span>ドラ表示:</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={DORA_TILE.image} alt={DORA_TILE.label} className="h-7 w-auto rounded-sm" />
              </span>
            </div>

            <p className="mb-4 min-h-[36px] text-xs leading-relaxed text-emerald-100">{statusLog}</p>

            {phase === 'ready' && (
              <button
                type="button"
                onClick={handleDropAndRaiseTiles}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-emerald-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
              >
                <RefreshCw className="h-4 w-4" />
                牌を落とす・上げる（開局）
              </button>
            )}

            {phase === 'shuffling' && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-800/80 px-6 py-3 text-sm font-bold text-amber-300">
                <RefreshCw className="h-4 w-4 animate-spin" />
                洗牌・牌山セット中...
              </div>
            )}

            {phase === 'playing' && (
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-[11px] text-emerald-300">あなたの捨て牌（河）</p>
                  <div className="flex min-h-[44px] flex-wrap items-center justify-center gap-1 rounded-xl bg-emerald-900/40 p-2">
                    {discards.length === 0 ? (
                      <span className="text-[11px] text-emerald-400/70">まだ捨て牌はありません</span>
                    ) : (
                      discards.map((tile, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`${tile.id}-${idx}`}
                          src={tile.image}
                          alt={tile.label}
                          className="h-9 w-auto rounded-sm shadow"
                        />
                      ))
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  {canAgari && (
                    <button
                      type="button"
                      onClick={() => void finishHanchan('tsumo')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-emerald-950 shadow-lg transition hover:bg-amber-400"
                    >
                      <Sparkles className="h-4 w-4" />
                      ツモ和了！（半荘精算へ）
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void finishHanchan('cpu-win')}
                    className="rounded-xl border border-emerald-700 bg-emerald-900/70 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-800"
                  >
                    CPUアガリで終局テスト
                  </button>
                </div>
              </div>
            )}
          </div>

          <CpuSeatCard cpu={cpus[0]} seatLabel="南家（下家）" />
        </div>

        {/* 自分（東家）：ドリンク＋手牌 */}
        <div className="mt-5 rounded-2xl border border-emerald-700/70 bg-emerald-950/75 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                東家（あなた）
              </span>
              {selectedDrink && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-700 bg-emerald-900/70 px-3 py-0.5 text-xs text-emerald-100">
                  <span>{selectedDrink.emoji}</span>
                  <span>{selectedDrink.name}</span>
                </span>
              )}
            </div>
            <span className="text-xs text-emerald-300">
              {phase === 'playing' ? '牌をクリックして打牌' : '着席中'}
            </span>
          </div>

          {/* 13枚の手牌 + ツモ牌 */}
          <div className="flex flex-wrap items-end justify-center gap-1 sm:gap-1.5">
            {hand.map((tile) => (
              <button
                key={tile.id}
                type="button"
                disabled={phase !== 'playing'}
                onClick={() => handleDiscard(tile, false)}
                title={tile.label}
                className="group rounded-md p-0.5 transition hover:-translate-y-1.5 disabled:cursor-default disabled:hover:translate-y-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tile.image}
                  alt={tile.label}
                  className="h-12 w-auto rounded shadow-md sm:h-14"
                />
              </button>
            ))}

            {drawnTile && phase === 'playing' && (
              <button
                type="button"
                onClick={() => handleDiscard(drawnTile, true)}
                title={`ツモ牌: ${drawnTile.label}`}
                className="ml-2 rounded-md border-2 border-amber-400/70 bg-amber-500/10 p-0.5 transition hover:-translate-y-1.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={drawnTile.image}
                  alt={drawnTile.label}
                  className="h-12 w-auto rounded shadow-md sm:h-14"
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 半荘精算モーダル */}
      {phase === 'settled' && settlements && mySettlement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-amber-500/40 bg-emerald-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6 text-amber-400" />
                <h2 className="text-lg font-extrabold text-white">半荘 精算結果（{rule.name}）</h2>
              </div>
              <span className="text-xs text-emerald-300">
                {isSavingResult ? 'Supabase保存中...' : '保存完了'}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-emerald-800 text-emerald-300">
                    <th className="py-2">着順</th>
                    <th className="py-2">プレイヤー</th>
                    <th className="py-2 text-right">持ち点</th>
                    <th className="py-2 text-right">ウマオカ込</th>
                    <th className="py-2 text-right">チップ</th>
                    <th className="py-2 text-right">場代等</th>
                    <th className="py-2 text-right">最終収支</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((row) => {
                    const isMe = row.id === 'me';
                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-emerald-900/70 ${
                          isMe ? 'bg-amber-500/10 font-bold text-white' : 'text-emerald-100'
                        }`}
                      >
                        <td className="py-2.5">{row.placement}着</td>
                        <td className="py-2.5">{row.name}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {row.finalScore.toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">
                          {row.totalRulePt >= 0 ? `+${row.totalRulePt}` : row.totalRulePt}pt
                        </td>
                        <td className="py-2.5 text-right tabular-nums">
                          {row.chipDelta >= 0 ? `+${row.chipDelta}` : row.chipDelta}枚
                        </td>
                        <td className="py-2.5 text-right text-rose-300 tabular-nums">
                          -{(row.gameFeePaid + row.topPrizeFeePaid).toLocaleString()}pt
                        </td>
                        <td
                          className={`py-2.5 text-right tabular-nums ${
                            row.netPointsDelta >= 0 ? 'text-amber-300' : 'text-rose-400'
                          }`}
                        >
                          {row.netPointsDelta >= 0
                            ? `+${row.netPointsDelta.toLocaleString()}`
                            : row.netPointsDelta.toLocaleString()}{' '}
                          pt
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Supabase反映前後の所持pt */}
            <div className="mt-5 rounded-2xl border border-emerald-800 bg-emerald-900/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-emerald-200">所持ポイント変動</span>
                <div className="font-black tabular-nums">
                  <span className="text-emerald-300">{previousPoints.toLocaleString()} pt</span>
                  <span className="mx-2 text-emerald-400">→</span>
                  <span className={player.points <= 0 ? 'text-rose-400' : 'text-amber-300'}>
                    {player.points.toLocaleString()} pt
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push('/')}
                className="rounded-xl border border-emerald-700 bg-emerald-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800"
              >
                ロビーへ戻る
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-emerald-950 transition hover:bg-amber-400"
              >
                {player.points <= 0 ? '所持pt不足（バイト画面へ）' : 'もう1半荘打つ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CpuSeatCard({
  cpu,
  seatLabel,
}: {
  readonly cpu: CpuProfile;
  readonly seatLabel: string;
}) {
  return (
    <div className="w-full max-w-[230px] rounded-2xl border border-emerald-700/70 bg-emerald-950/80 p-3 shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-emerald-300">{seatLabel}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStrengthBadgeStyle(
            cpu.strength,
          )}`}
        >
          {cpu.strengthLabel}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2.5">
        <span className="text-2xl">{cpu.avatarEmoji}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{cpu.name}</p>
          <p className="truncate text-[11px] text-emerald-300">{cpu.title}</p>
        </div>
      </div>
      <p className="mt-2 truncate text-[11px] text-emerald-100/80">{cpu.catchphrase}</p>
    </div>
  );
}
