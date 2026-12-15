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
import { CharacterPortrait, PopButton, PopCard } from './ui/PopPrimitives';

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

function getStrengthBadgeClass(strength: CpuProfile['strength']): string {
  switch (strength) {
    case 'weak':
      return 'bg-[#B9F6CA] text-[#3E2723]';
    case 'normal':
      return 'bg-[#81D4FA] text-[#3E2723]';
    case 'strong':
      return 'bg-[#FFD54F] text-[#3E2723]';
    case 'pro':
      return 'bg-[#EA80FC] text-[#3E2723]';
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

  // 2D HUD トグル（「ラス半」「もしラス」）
  const [isLasHanDeclared, setIsLasHanDeclared] = useState<boolean>(false);
  const [isMoshiLasDeclared, setIsMoshiLasDeclared] = useState<boolean>(false);

  // 実機センターコンソール用：点差表示切替＆サイコロ出目
  const [showScoreDiff, setShowScoreDiff] = useState<boolean>(false);
  const [diceValues, setDiceValues] = useState<readonly [number, number]>([3, 5]);

  const [hand, setHand] = useState<readonly TileItem[]>(INITIAL_HAND);
  const [drawnTile, setDrawnTile] = useState<TileItem | null>(null);
  const [discards, setDiscards] = useState<readonly TileItem[]>([]);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [statusLog, setStatusLog] = useState<string>(
    '中央サイコロBOXの「落/上」または「サイコロ」ボタンを押して開局しよう！',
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
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    setDiceValues([d1, d2]);
    setPhase('shuffling');
    setStatusLog(`サイコロ ${d1}・${d2}！ウィーン… ガラガラ… 全自動卓が4面の牌山を積み上げています！`);

    window.setTimeout(() => {
      setHand(INITIAL_HAND);
      setDiscards([]);
      setTurnIndex(0);
      setDrawnTile(DRAW_SEQUENCE[0] ?? null);
      setPhase('playing');
      setStatusLog('東1局 スタート！手牌をクリックして打牌しよう！');
    }, 900);
  };

  const handleRollDiceOnly = () => {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    setDiceValues([d1, d2]);
    setStatusLog(`サイコロボタン押下：出目は「${d1}」と「${d2}」（合計 ${d1 + d2}）！`);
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
        setStatusLog('ツモ！タンヤオ・平和・赤2の聴牌＆アガリ牌！「ツモ和了」を押そう！');
      } else {
        setStatusLog(`${tileToDiscard.label}を打牌！サクサク進行中…（${nextTurn + 1}巡目）`);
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
        ? 'ツモ和了！満貫 8,000点＋祝儀2枚でトップ確定！'
        : `${cpus[0].name}に満貫をツモられました… 半荘精算へ！`,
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
    setStatusLog('新しい半荘の準備OK！中央の「落/上」ボタンを押してください。');
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <PopCard className="max-w-md bg-[#FFEBEE] p-6 text-center">
          <p className="font-black text-[#B71C1C]">エラーが発生しました</p>
          <p className="mt-2 text-sm font-bold text-[#3E2723]">{error}</p>
          <PopButton variant="emerald" onClick={() => router.push('/')} className="mt-4 px-5 py-2 text-sm">
            ロビーへ戻る
          </PopButton>
        </PopCard>
      </div>
    );
  }

  if (!player || !cpus) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#2ECC71] border-t-transparent" />
          <p className="mt-4 text-sm font-black text-[#3E2723]">卓へ案内しています...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6">
      {/* 2Dゲーム HUD トップバー：ルール・点棒・チップ・ドリンク・ラス半/もしラス */}
      <PopCard className="mb-4 bg-[#FFF8E1] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <PopButton
              variant="white"
              onClick={() => router.push('/')}
              className="px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              ロビー
            </PopButton>
            <div>
              <p className="text-sm font-black text-[#3E2723]">{rule.name}</p>
              <p className="text-[11px] font-bold text-[#6D4C41]">{rule.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isBeginnerDeclared && (
              <span className="rounded-xl border-2 border-[#3E2723] bg-[#4FC3F7] px-2.5 py-1 font-black text-[#3E2723]">
                🔰 点数サポートON
              </span>
            )}
            <span className="rounded-xl border-2 border-[#3E2723] bg-white px-3 py-1 font-black text-[#3E2723] tabular-nums">
              💰 {player.points.toLocaleString()} pt
            </span>
            <span className="rounded-xl border-2 border-[#3E2723] bg-white px-3 py-1 font-black text-[#3E2723] tabular-nums">
              🪙 {player.chips}枚
            </span>
            {selectedDrink && (
              <span className="rounded-xl border-2 border-[#3E2723] bg-[#FFFDF7] px-3 py-1 font-black text-[#3E2723]">
                {selectedDrink.emoji} {selectedDrink.name}
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsLasHanDeclared((prev) => !prev)}
              aria-pressed={isLasHanDeclared}
              className={`rounded-xl border-2 border-[#3E2723] px-3 py-1 font-black shadow-[0_2px_0_#3E2723] transition-all active:translate-y-0.5 active:shadow-none ${
                isLasHanDeclared ? 'bg-[#FF7043] text-white' : 'bg-white text-[#3E2723]'
              }`}
            >
              {isLasHanDeclared ? '🔥 ラス半ON' : 'ラス半'}
            </button>
            <button
              type="button"
              onClick={() => setIsMoshiLasDeclared((prev) => !prev)}
              aria-pressed={isMoshiLasDeclared}
              className={`rounded-xl border-2 border-[#3E2723] px-3 py-1 font-black shadow-[0_2px_0_#3E2723] transition-all active:translate-y-0.5 active:shadow-none ${
                isMoshiLasDeclared ? 'bg-[#FFD54F] text-[#3E2723]' : 'bg-white text-[#3E2723]'
              }`}
            >
              {isMoshiLasDeclared ? '⚡ もしラスON' : 'もしラス'}
            </button>

            <span className="rounded-xl border-2 border-[#3E2723] bg-[#E8F8F0] px-2.5 py-1 text-[10px] font-black text-[#3E2723]">
              {source === 'supabase' ? '☁️ Supabase' : '💾 ローカル'}
            </span>
          </div>
        </div>
      </PopCard>

      {/* 対面CPU（西家） */}
      <div className="mb-3 flex justify-center">
        <CpuSeatCard cpu={cpus[1]} seatLabel="西家（対面）" />
      </div>

      {/* メインフロア：上家CPU / 全自動麻雀卓 / 下家CPU */}
      <div className="grid items-center gap-4 lg:grid-cols-[200px_1fr_200px]">
        <div className="flex justify-center">
          <CpuSeatCard cpu={cpus[2]} seatLabel="北家（上家）" />
        </div>

        {/* 2Dゲーム調 全自動麻雀卓（木目枠 #F5E6CA + 濃茶輪郭 #3E2723 + 鮮やかエメラルド #2ECC71） */}
        <div className="rounded-[32px] border-4 border-[#3E2723] bg-[#F5E6CA] p-2.5 shadow-[0_8px_0_#3E2723]">
          <div className="rounded-[22px] border-4 border-[#3E2723] bg-[#2ECC71] p-4 shadow-inner sm:p-5">
            {/* 対面（西家）牌山 */}
            <div className="mb-3 flex justify-center">
              <TileWall orientation="horizontal" raised={wallsRaised} shuffling={phase === 'shuffling'} />
            </div>

            <div className="flex items-center justify-between gap-2 sm:gap-4">
              {/* 上家（北家）牌山 */}
              <div className="hidden sm:flex">
                <TileWall orientation="vertical" raised={wallsRaised} shuffling={phase === 'shuffling'} />
              </div>

              {/* 中央エリア：実況＋実機センターコンソール＋河 */}
              <div className="flex flex-1 flex-col items-center gap-3">
                <div className="w-full max-w-md rounded-xl border-2 border-[#3E2723] bg-white/95 px-3 py-1.5 text-center text-xs font-extrabold text-[#3E2723] shadow-[0_2px_0_#3E2723]">
                  {statusLog}
                </div>

                {/* 実機風 センターコンソール（サイコロBOX：4面LED表示＋埋込物理ボタン群） */}
                <div className="w-full max-w-[330px] rounded-[26px] border-4 border-[#1B110F] bg-gradient-to-b from-[#3A3532] to-[#262220] p-3 text-white shadow-[0_6px_0_#1B110F]">
                  {/* 対面（西）LED点数窓 */}
                  <div className="flex items-center justify-center gap-2 rounded-t-xl border-b border-white/10 bg-[#181615] px-3 py-1 text-[11px]">
                    <span className="rounded bg-stone-700 px-1.5 py-0.5 font-black text-stone-200">
                      西
                    </span>
                    <span className="font-mono text-sm font-black tracking-widest text-[#2ECC71]">
                      {showScoreDiff ? '±0' : '25000'}
                    </span>
                  </div>

                  {/* 中段：北LED / 物理スイッチ＆中央サイコロ丸ボタン / 南LED */}
                  <div className="my-2 grid grid-cols-[56px_1fr_56px] items-center gap-2">
                    <div className="flex flex-col items-center rounded-lg border border-white/10 bg-[#181615] py-2 text-[10px]">
                      <span className="rounded bg-stone-700 px-1.5 py-0.5 font-black text-stone-200">
                        北
                      </span>
                      <span className="mt-1 font-mono text-xs font-black text-[#2ECC71]">
                        {showScoreDiff ? '±0' : '25000'}
                      </span>
                    </div>

                    {/* 中央物理スイッチ盤 */}
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="rounded bg-[#FFD54F] px-1.5 py-0.5 font-black text-[#3E2723]">
                          東1局 0本
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-stone-300">
                          ドラ
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={DORA_TILE.image}
                            alt={DORA_TILE.label}
                            className="h-5 w-auto rounded-sm border border-white/30"
                          />
                        </span>
                      </div>

                      {/* 実機配置：左「落/上（セット）」・中央「丸型サイコロ」・右「点差」 */}
                      <div className="flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleDropAndRaiseTiles}
                          disabled={phase === 'shuffling'}
                          title="牌を落とす・上げる"
                          className="group flex flex-col items-center gap-1"
                        >
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#141110] shadow-[0_3px_0_#141110] transition-all active:translate-y-0.5 active:shadow-none ${
                              phase === 'ready'
                                ? 'bg-[#2ECC71] text-[#141110] ring-2 ring-[#2ECC71]/50'
                                : phase === 'shuffling'
                                  ? 'bg-[#FFD54F] text-[#3E2723]'
                                  : 'bg-[#4E4844] text-stone-200 hover:bg-[#5E5752]'
                            }`}
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${phase === 'shuffling' ? 'animate-spin' : ''}`}
                            />
                          </span>
                          <span className="text-[9px] font-black tracking-tight text-stone-300">
                            落/上
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={phase === 'ready' ? handleDropAndRaiseTiles : handleRollDiceOnly}
                          title="サイコロを振る"
                          className="group flex flex-col items-center gap-1"
                        >
                          <span className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-[3px] border-[#141110] bg-gradient-to-b from-[#FFFDF7] to-[#E0D8C8] text-[#3E2723] shadow-[0_4px_0_#141110] ring-2 ring-[#FFD54F]/70 transition-all group-hover:brightness-105 active:translate-y-1 active:shadow-none">
                            <Dices className="h-5 w-5 text-[#D84315]" />
                            <span className="text-[10px] font-black leading-none tabular-nums">
                              {diceValues[0]}・{diceValues[1]}
                            </span>
                          </span>
                          <span className="text-[9px] font-black text-[#FFD54F]">サイコロ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowScoreDiff((prev) => !prev)}
                          aria-pressed={showScoreDiff}
                          title="持ち点／点差表示切替"
                          className="group flex flex-col items-center gap-1"
                        >
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#141110] text-[10px] font-black shadow-[0_3px_0_#141110] transition-all active:translate-y-0.5 active:shadow-none ${
                              showScoreDiff
                                ? 'bg-[#4FC3F7] text-[#141110]'
                                : 'bg-[#4E4844] text-stone-200 hover:bg-[#5E5752]'
                            }`}
                          >
                            ±差
                          </span>
                          <span className="text-[9px] font-black tracking-tight text-stone-300">
                            点差
                          </span>
                        </button>
                      </div>

                      {phase === 'playing' && (
                        <div className="flex flex-col items-center gap-1 pt-0.5">
                          {canAgari ? (
                            <PopButton
                              variant="amber"
                              onClick={() => void finishHanchan('tsumo')}
                              className="px-3.5 py-1.5 text-xs"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              ツモ和了！
                            </PopButton>
                          ) : (
                            <span className="text-[10px] font-black text-[#FFD54F]">
                              東1局 {turnIndex + 1}巡目
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void finishHanchan('cpu-win')}
                            className="text-[10px] font-bold text-stone-400 underline hover:text-white"
                          >
                            CPUアガリで終局テスト
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-center rounded-lg border border-white/10 bg-[#181615] py-2 text-[10px]">
                      <span className="rounded bg-stone-700 px-1.5 py-0.5 font-black text-stone-200">
                        南
                      </span>
                      <span className="mt-1 font-mono text-xs font-black text-[#2ECC71]">
                        {showScoreDiff ? '±0' : '25000'}
                      </span>
                    </div>
                  </div>

                  {/* 自分（東・親）LED点数窓 */}
                  <div className="flex items-center justify-center gap-2 rounded-b-xl border-t border-white/10 bg-[#181615] px-3 py-1 text-[11px]">
                    <span className="rounded bg-[#FFD54F] px-1.5 py-0.5 font-black text-[#3E2723]">
                      東・親
                    </span>
                    <span className="font-mono text-sm font-black tracking-widest text-[#FFD54F]">
                      {showScoreDiff ? '±0' : '25000'}
                    </span>
                  </div>
                </div>

                {/* あなたの捨て牌（河） */}
                <div className="w-full max-w-md rounded-xl border-2 border-[#3E2723] bg-[#25A25A] p-2">
                  <p className="mb-1 text-center text-[10px] font-black text-[#FFFDF7]">
                    あなたの河（捨て牌）
                  </p>
                  <div className="flex min-h-[42px] flex-wrap items-center justify-center gap-1">
                    {discards.length === 0 ? (
                      <span className="text-[11px] font-bold text-white/80">
                        {phase === 'playing' ? '下の牌をクリックして打牌！' : '開局待ち'}
                      </span>
                    ) : (
                      discards.map((tile, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`${tile.id}-${idx}`}
                          src={tile.image}
                          alt={tile.label}
                          className="h-9 w-auto rounded-sm border border-[#3E2723]/40 shadow"
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* 下家（南家）牌山 */}
              <div className="hidden sm:flex">
                <TileWall orientation="vertical" raised={wallsRaised} shuffling={phase === 'shuffling'} />
              </div>
            </div>

            {/* 自分（東家）牌山 */}
            <div className="mt-3 flex justify-center">
              <TileWall orientation="horizontal" raised={wallsRaised} shuffling={phase === 'shuffling'} />
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <CpuSeatCard cpu={cpus[0]} seatLabel="南家（下家）" />
        </div>
      </div>

      {/* 自分の手牌 & 点棒ケースHUD */}
      <PopCard className="mt-4 bg-[#FFFDF7] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border-2 border-[#3E2723] bg-[#FFD54F] px-2.5 py-0.5 text-xs font-black text-[#3E2723]">
              東家（あなた）
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#3E2723] bg-[#FFF8E1] px-2.5 py-0.5 text-xs font-black text-[#3E2723]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/pai-images/tennbou-000.png" alt="点棒" className="h-3 w-auto" />
              点棒: 25,000点
            </span>
          </div>
          <span className="text-xs font-extrabold text-[#6D4C41]">
            {phase === 'playing' ? '👆 牌をクリックして打牌！' : '着席中'}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-center gap-1 rounded-2xl border-[3px] border-[#3E2723] bg-[#E8F8F0] p-3 sm:gap-1.5">
          {hand.map((tile) => (
            <button
              key={tile.id}
              type="button"
              disabled={phase !== 'playing'}
              onClick={() => handleDiscard(tile, false)}
              title={tile.label}
              className="rounded-lg p-0.5 transition-transform hover:-translate-y-2 disabled:cursor-default disabled:hover:translate-y-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tile.image}
                alt={tile.label}
                className="h-12 w-auto rounded border border-[#3E2723]/30 shadow-sm sm:h-14"
              />
            </button>
          ))}

          {drawnTile && phase === 'playing' && (
            <button
              type="button"
              onClick={() => handleDiscard(drawnTile, true)}
              title={`ツモ牌: ${drawnTile.label}`}
              className="ml-2 rounded-xl border-[3px] border-[#3E2723] bg-[#FFD54F] p-1 shadow-[0_3px_0_#3E2723] transition-transform hover:-translate-y-2 active:translate-y-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={drawnTile.image}
                alt={drawnTile.label}
                className="h-12 w-auto rounded sm:h-14"
              />
            </button>
          )}
        </div>
      </PopCard>

      {/* 半荘精算モーダル（2Dゲーム調） */}
      {phase === 'settled' && settlements && mySettlement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2723]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-3xl border-4 border-[#3E2723] bg-[#FFFDF7] p-6 shadow-[0_8px_0_#3E2723]">
            <div className="flex items-center justify-between border-b-[3px] border-[#3E2723]/20 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6 text-[#FF8F00]" />
                <h2 className="text-lg font-black text-[#3E2723]">
                  半荘 精算結果（{rule.name}）
                </h2>
              </div>
              <span className="rounded-lg border-2 border-[#3E2723] bg-[#E8F8F0] px-2.5 py-0.5 text-xs font-black text-[#3E2723]">
                {isSavingResult ? '保存中...' : '保存完了！'}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b-2 border-[#3E2723]/20 text-[#6D4C41]">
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
                        className={`border-b border-[#3E2723]/10 ${
                          isMe ? 'bg-[#FFF8E1] font-black text-[#3E2723]' : 'font-bold text-[#3E2723]/80'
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
                        <td className="py-2.5 text-right text-[#D32F2F] tabular-nums">
                          -{(row.gameFeePaid + row.topPrizeFeePaid).toLocaleString()}pt
                        </td>
                        <td
                          className={`py-2.5 text-right tabular-nums ${
                            row.netPointsDelta >= 0 ? 'text-[#2E7D32]' : 'text-[#D32F2F]'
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

            <div className="mt-5 rounded-2xl border-[3px] border-[#3E2723] bg-[#E8F8F0] p-4 shadow-[0_3px_0_#3E2723]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-black text-[#3E2723]">所持ポイント変動</span>
                <div className="font-black tabular-nums">
                  <span className="text-[#6D4C41]">{previousPoints.toLocaleString()} pt</span>
                  <span className="mx-2 text-[#3E2723]">→</span>
                  <span className={player.points <= 0 ? 'text-[#D32F2F]' : 'text-[#2E7D32]'}>
                    {player.points.toLocaleString()} pt
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <PopButton variant="white" onClick={() => router.push('/')} className="px-5 py-2.5 text-sm">
                ロビーへ戻る
              </PopButton>
              <PopButton variant="emerald" onClick={handleReplay} className="px-5 py-2.5 text-sm">
                {player.points <= 0 ? '所持pt不足（バイト画面へ）' : 'もう1半荘打つ！'}
              </PopButton>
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
      className={`flex items-center justify-center rounded-lg border-2 border-[#3E2723] bg-[#219653] p-1 transition-all duration-500 ${
        orientation === 'horizontal' ? 'flex-row gap-0.5' : 'flex-col gap-0.5'
      } ${shuffling ? 'animate-pulse opacity-60' : ''}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`rounded-[3px] border border-[#3E2723] transition-all duration-500 ${
            orientation === 'horizontal' ? 'h-3.5 w-3' : 'h-3 w-3.5'
          } ${raised ? 'bg-[#FFD54F] shadow-[0_1px_0_#3E2723]' : 'bg-[#1B5E20]/50'}`}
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
    <PopCard className="w-full max-w-[205px] bg-[#FFFDF7] p-3">
      <p className="mb-2 text-center text-[10px] font-black text-[#6D4C41]">{seatLabel}</p>
      <CharacterPortrait
        name={cpu.name}
        roleLabel={cpu.title}
        emoji={cpu.avatarEmoji}
        badgeText={cpu.strengthLabel}
        badgeClassName={getStrengthBadgeClass(cpu.strength)}
        accentBg="bg-[#FFF8E1]"
        size="sm"
      />
      <p className="mt-2 truncate rounded-lg bg-[#FFF8E1] px-2 py-1 text-center text-[10px] font-bold text-[#3E2723]">
        {cpu.catchphrase}
      </p>
    </PopCard>
  );
}
