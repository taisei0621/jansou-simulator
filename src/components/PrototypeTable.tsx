'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Award, Dices, RefreshCw, Sparkles } from 'lucide-react';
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
      return 'bg-emerald-100 text-emerald-800';
    case 'normal':
      return 'bg-sky-100 text-sky-800';
    case 'strong':
      return 'bg-amber-100 text-amber-800';
    case 'pro':
      return 'bg-purple-100 text-purple-800';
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
    '中央サイコロBOXの「牌を落とす・上げる」を押して開局してください。',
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
  const wallsRaised = phase === 'playing' || phase === 'settled';

  const mySettlement = useMemo(
    () => settlements?.find((s) => s.id === 'me') ?? null,
    [settlements],
  );

  const handleDropAndRaiseTiles = () => {
    setPhase('shuffling');
    setStatusLog('ウィーン… ガラガラ… 全自動卓が牌を落とし、4面の牌山を積み上げています…');

    window.setTimeout(() => {
      setHand(INITIAL_HAND);
      setDiscards([]);
      setTurnIndex(0);
      setDrawnTile(DRAW_SEQUENCE[0] ?? null);
      setPhase('playing');
      setStatusLog('東1局 開始！手前の牌をクリックして打牌してください。');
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
        setStatusLog(`${tileToDiscard.label}を打牌。同卓者もテンポよく進行中…（${nextTurn + 1}巡目）`);
      }
    } else {
      void finishHanchan('tsumo');
    }
  };

  const finishHanchan = async (outcome: 'tsumo' | 'cpu-win') => {
    if (!cpus || !guestIdRef.current || !player) return;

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
        <div className="max-w-md rounded-2xl border border-rose-300 bg-white p-6 text-center shadow-lg">
          <p className="font-bold text-rose-700">エラーが発生しました</p>
          <p className="mt-2 text-sm text-stone-600">{error}</p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white"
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
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
          <p className="mt-4 text-sm font-medium text-stone-600">卓へ案内しています...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6">
      {/* 明るい雀荘のトップバー */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            ロビー
          </button>
          <div>
            <p className="text-sm font-extrabold text-emerald-800">{rule.name}</p>
            <p className="text-[11px] text-stone-500">{rule.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {isBeginnerDeclared && (
            <span className="rounded-full border border-sky-300 bg-sky-50 px-3 py-1 font-bold text-sky-800">
              🔰 点数計算サポートON
            </span>
          )}
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-900 tabular-nums">
            所持: {player.points.toLocaleString()} pt
          </span>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-600">
            {source === 'supabase' ? 'Supabase連携' : 'ローカル保存'}
          </span>
        </div>
      </header>

      {/* 対面の席（西家） */}
      <div className="mb-3 flex justify-center">
        <CpuSeatCard cpu={cpus[1]} seatLabel="西家（対面）" />
      </div>

      {/* メインフロア：上家CPU / 全自動麻雀卓 / 下家CPU */}
      <div className="grid items-center gap-4 lg:grid-cols-[210px_1fr_210px]">
        <div className="flex justify-center">
          <CpuSeatCard cpu={cpus[2]} seatLabel="北家（上家）" />
        </div>

        {/* 実物風の全自動麻雀卓（外枠＋明るいラシャ＋牌山＋サイコロBOX） */}
        <div className="relative rounded-[28px] border-[10px] border-[#2d2825] bg-[#221e1c] p-2 shadow-[0_18px_40px_rgba(0,0,0,0.22)]">
          {/* 卓枠の点棒ケース風ライン */}
          <div className="relative rounded-[18px] border-2 border-[#3c3530] bg-[radial-gradient(circle_at_center,#1e9458_0%,#147041_100%)] p-4 sm:p-6">
            {/* 対面（西家）の牌山 */}
            <div className="mb-3 flex justify-center">
              <TileWall orientation="horizontal" raised={wallsRaised} shuffling={phase === 'shuffling'} />
            </div>

            <div className="flex items-center justify-between gap-2 sm:gap-4">
              {/* 上家（北家）の牌山 */}
              <div className="hidden sm:flex">
                <TileWall orientation="vertical" raised={wallsRaised} shuffling={phase === 'shuffling'} />
              </div>

              {/* 中央卓内エリア：河 + サイコロBOX */}
              <div className="flex flex-1 flex-col items-center gap-3">
                {/* 実況メッセージ */}
                <div className="w-full max-w-md rounded-xl bg-black/25 px-3 py-2 text-center text-xs font-medium text-white backdrop-blur-[1px]">
                  {statusLog}
                </div>

                {/* 全自動卓の中央サイコロBOX（4面デジタル点数表示＋操作ボタン） */}
                <div className="w-full max-w-[300px] rounded-2xl border-4 border-[#1d1a18] bg-[#282422] p-3 text-white shadow-xl">
                  {/* 対面（西）デジタル表示 */}
                  <div className="flex items-center justify-center gap-2 border-b border-stone-700 pb-1.5 text-[11px]">
                    <span className="rounded bg-stone-700 px-1.5 py-0.5 font-bold text-stone-200">西</span>
                    <span className="font-mono text-sm font-bold tracking-wider text-emerald-400">
                      25,000
                    </span>
                  </div>

                  <div className="my-2 grid grid-cols-[54px_1fr_54px] items-center gap-2">
                    {/* 上家（北）デジタル表示 */}
                    <div className="flex flex-col items-center border-r border-stone-700 pr-1.5 text-[10px]">
                      <span className="rounded bg-stone-700 px-1.5 py-0.5 font-bold text-stone-200">北</span>
                      <span className="mt-1 font-mono text-xs font-bold text-emerald-400">25000</span>
                    </div>

                    {/* 中央：局・ドラ・サイコロ/昇降ボタン */}
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                          東1局
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-300">
                          ドラ
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={DORA_TILE.image}
                            alt={DORA_TILE.label}
                            className="h-6 w-auto rounded-sm border border-stone-600"
                          />
                        </span>
                      </div>

                      {phase === 'ready' && (
                        <button
                          type="button"
                          onClick={handleDropAndRaiseTiles}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-black text-stone-900 shadow transition hover:from-amber-300 hover:to-amber-400 active:scale-95"
                        >
                          <Dices className="h-4 w-4" />
                          牌を落とす・上げる
                        </button>
                      )}

                      {phase === 'shuffling' && (
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-stone-700 px-3 py-2 text-xs font-bold text-amber-300">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          昇降中...
                        </div>
                      )}

                      {phase === 'playing' && (
                        <div className="flex flex-col items-center gap-1.5">
                          {canAgari ? (
                            <button
                              type="button"
                              onClick={() => void finishHanchan('tsumo')}
                              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-stone-900 shadow transition hover:bg-amber-300"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              ツモ和了！
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-300">
                              対局進行中（{turnIndex + 1}巡目）
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void finishHanchan('cpu-win')}
                            className="text-[10px] text-stone-400 underline hover:text-stone-200"
                          >
                            CPUアガリで終局テスト
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 下家（南）デジタル表示 */}
                    <div className="flex flex-col items-center border-l border-stone-700 pl-1.5 text-[10px]">
                      <span className="rounded bg-stone-700 px-1.5 py-0.5 font-bold text-stone-200">南</span>
                      <span className="mt-1 font-mono text-xs font-bold text-emerald-400">25000</span>
                    </div>
                  </div>

                  {/* 自分（東）デジタル表示 */}
                  <div className="flex items-center justify-center gap-2 border-t border-stone-700 pt-1.5 text-[11px]">
                    <span className="rounded bg-amber-500 px-1.5 py-0.5 font-black text-stone-950">東</span>
                    <span className="font-mono text-sm font-bold tracking-wider text-amber-300">
                      25,000
                    </span>
                  </div>
                </div>

                {/* 自分の捨て牌（河） */}
                <div className="w-full max-w-md rounded-xl border border-emerald-900/30 bg-black/15 p-2">
                  <p className="mb-1 text-center text-[10px] font-semibold text-emerald-100/90">
                    あなたの河（捨て牌）
                  </p>
                  <div className="flex min-h-[42px] flex-wrap items-center justify-center gap-1">
                    {discards.length === 0 ? (
                      <span className="text-[11px] text-emerald-100/60">
                        {phase === 'playing' ? '手前の牌をクリックして打牌' : '開局待ち'}
                      </span>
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
              </div>

              {/* 下家（南家）の牌山 */}
              <div className="hidden sm:flex">
                <TileWall orientation="vertical" raised={wallsRaised} shuffling={phase === 'shuffling'} />
              </div>
            </div>

            {/* 自分（東家）の牌山 */}
            <div className="mt-3 flex justify-center">
              <TileWall orientation="horizontal" raised={wallsRaised} shuffling={phase === 'shuffling'} />
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <CpuSeatCard cpu={cpus[0]} seatLabel="南家（下家）" />
        </div>
      </div>

      {/* 自分の席：ドリンクコースター＋手牌 */}
      <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-md">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900">
              東家（あなた）
            </span>
            {selectedDrink && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-0.5 text-xs font-medium text-stone-700">
                <span>{selectedDrink.emoji}</span>
                <span>{selectedDrink.name}</span>
              </span>
            )}
          </div>
          <span className="text-xs font-medium text-stone-500">
            {phase === 'playing' ? '牌をクリックして打牌してください' : '着席中'}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-center gap-1 rounded-xl bg-emerald-50/80 p-3 sm:gap-1.5">
          {hand.map((tile) => (
            <button
              key={tile.id}
              type="button"
              disabled={phase !== 'playing'}
              onClick={() => handleDiscard(tile, false)}
              title={tile.label}
              className="rounded-md p-0.5 transition hover:-translate-y-1.5 disabled:cursor-default disabled:hover:translate-y-0"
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
              className="ml-2 rounded-md border-2 border-amber-400 bg-amber-100/80 p-0.5 transition hover:-translate-y-1.5"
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

      {/* 半荘精算モーダル */}
      {phase === 'settled' && settlements && mySettlement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6 text-amber-500" />
                <h2 className="text-lg font-extrabold text-stone-900">
                  半荘 精算結果（{rule.name}）
                </h2>
              </div>
              <span className="text-xs font-medium text-emerald-700">
                {isSavingResult ? 'Supabase保存中...' : '保存完了'}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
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
                        className={`border-b border-stone-100 ${
                          isMe ? 'bg-amber-50 font-bold text-stone-900' : 'text-stone-700'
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
                        <td className="py-2.5 text-right text-rose-600 tabular-nums">
                          -{(row.gameFeePaid + row.topPrizeFeePaid).toLocaleString()}pt
                        </td>
                        <td
                          className={`py-2.5 text-right tabular-nums ${
                            row.netPointsDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'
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

            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-emerald-900">所持ポイント変動</span>
                <div className="font-black tabular-nums">
                  <span className="text-stone-500">{previousPoints.toLocaleString()} pt</span>
                  <span className="mx-2 text-stone-400">→</span>
                  <span className={player.points <= 0 ? 'text-rose-600' : 'text-emerald-700'}>
                    {player.points.toLocaleString()} pt
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push('/')}
                className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-bold text-stone-700 transition hover:bg-stone-50"
              >
                ロビーへ戻る
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-emerald-500"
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

/** 全自動卓の4辺にある牌山（せり上がり演出付き） */
function TileWall({
  orientation,
  raised,
  shuffling,
}: {
  readonly orientation: 'horizontal' | 'vertical';
  readonly raised: boolean;
  readonly shuffling: boolean;
}) {
  const count = 13;
  return (
    <div
      className={`flex items-center justify-center rounded-md border border-emerald-900/40 bg-[#0e5732] p-1 transition-all duration-500 ${
        orientation === 'horizontal' ? 'flex-row gap-0.5' : 'flex-col gap-0.5'
      } ${shuffling ? 'animate-pulse opacity-60' : ''}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`rounded-[2px] border transition-all duration-500 ${
            orientation === 'horizontal' ? 'h-3.5 w-3' : 'h-3 w-3.5'
          } ${
            raised
              ? 'border-amber-600/70 bg-gradient-to-b from-amber-400 to-amber-500 shadow-sm'
              : 'border-emerald-950/60 bg-emerald-950/40'
          }`}
        />
      ))}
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
    <div className="w-full max-w-[230px] rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-stone-500">{seatLabel}</span>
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
          <p className="truncate text-sm font-bold text-stone-900">{cpu.name}</p>
          <p className="truncate text-[11px] text-stone-500">{cpu.title}</p>
        </div>
      </div>
      <p className="mt-2 truncate text-[11px] text-stone-600">{cpu.catchphrase}</p>
    </div>
  );
}
