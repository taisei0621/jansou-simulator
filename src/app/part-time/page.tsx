'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Briefcase, Coins, Sparkles } from 'lucide-react';
import { PopButton, PopCard } from '@/components/ui/PopPrimitives';
import { getOrCreateGuestId } from '@/lib/player/guest-id';
import {
  fetchOrCreateGuestPlayer,
  INITIAL_PLAYER_POINTS,
  updatePlayerPoints,
  type PersistenceSource,
} from '@/lib/player/player-repository';
import type { PlayerProfile } from '@/types/player';

const EARN_PER_CLICK = 100;
const MAX_PART_TIME_POINTS = INITIAL_PLAYER_POINTS;

const TASKS = [
  '卓のラシャをピカピカに拭いた！',
  'おしぼりを人数分バッチリ用意！',
  '点棒ケースを綺麗に整理した！',
  'お客様にキンキンのドリンクを届けた！',
  '麻雀牌をツルツルに磨いた！',
] as const;

interface FloatingPopup {
  readonly id: number;
  readonly xPercent: number;
}

export default function PartTimePage() {
  const router = useRouter();
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [source, setSource] = useState<PersistenceSource>('local-fallback');
  const [points, setPoints] = useState<number>(0);
  const [clickCount, setClickCount] = useState<number>(0);
  const [popups, setPopups] = useState<readonly FloatingPopup[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const guestIdRef = useRef<string | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const nextPopupIdRef = useRef<number>(1);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const guestId = getOrCreateGuestId();
        guestIdRef.current = guestId;
        const result = await fetchOrCreateGuestPlayer(guestId);
        if (!active) return;
        setPlayer(result.player);
        setPoints(result.player.points);
        setSource(result.source);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'データの読み込みに失敗しました');
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const isGoalReached = points >= MAX_PART_TIME_POINTS;
  const progressPercent = Math.max(0, Math.min(100, (points / MAX_PART_TIME_POINTS) * 100));
  const lastTaskMessage = TASKS[clickCount % TASKS.length] ?? TASKS[0];

  const handleWorkClick = () => {
    if (isGoalReached || !guestIdRef.current) return;

    const nextPoints = Math.min(MAX_PART_TIME_POINTS, points + EARN_PER_CLICK);
    setPoints(nextPoints);
    setClickCount((prev) => prev + 1);

    // 「+100pt!」ポップアップ文字をボタン上に飛び出させる
    const popupId = nextPopupIdRef.current;
    nextPopupIdRef.current += 1;
    const xPercent = 25 + Math.floor(Math.random() * 50);
    setPopups((prev) => [...prev.slice(-8), { id: popupId, xPercent }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== popupId));
    }, 750);

    const guestId = guestIdRef.current;
    setIsSaving(true);
    saveChainRef.current = saveChainRef.current
      .then(async () => {
        const updated = await updatePlayerPoints(guestId, nextPoints);
        setPlayer(updated.player);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : '保存に失敗しました');
      })
      .finally(() => {
        setIsSaving(false);
      });
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <PopCard className="max-w-md bg-[#FFEBEE] p-6 text-center">
          <p className="font-black text-[#B71C1C]">エラーが発生しました</p>
          <p className="mt-2 text-sm font-bold text-[#3E2723]">{error}</p>
          <PopButton variant="emerald" onClick={() => router.push('/')} className="mt-4 px-5 py-2 text-sm">
            入店画面へ戻る
          </PopButton>
        </PopCard>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#2ECC71] border-t-transparent" />
          <p className="mt-4 text-sm font-black text-[#3E2723]">バイトシフトを確認中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PopButton
        variant="white"
        onClick={() => router.push('/')}
        className="mb-6 px-4 py-2 text-xs"
      >
        <ArrowLeft className="h-4 w-4" />
        雀荘ロビーへ戻る
      </PopButton>

      <PopCard className="bg-[#FFFDF7] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-[3px] border-[#3E2723] bg-[#FFD54F] text-[#3E2723] shadow-[0_3px_0_#3E2723]">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-[#3E2723]">雀荘アルバイト！連打チャレンジ</h1>
              <p className="text-xs font-bold text-[#6D4C41]">
                タップ連打で軍資金 10,000pt を貯めよう！
              </p>
            </div>
          </div>
          <span className="rounded-xl border-2 border-[#3E2723] bg-[#E8F8F0] px-3 py-1 text-[11px] font-black text-[#3E2723]">
            {isSaving ? '💾 保存中...' : source === 'supabase' ? '☁️ Supabase保存済' : '💾 ローカル保存済'}
          </span>
        </div>

        {/* 所持pt & アーケード風ゲージ */}
        <div className="mt-6 rounded-2xl border-[3px] border-[#3E2723] bg-[#FFF8E1] p-5 shadow-[0_4px_0_#3E2723]">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-black text-[#6D4C41]">現在の所持ポイント</span>
            <span className="rounded-lg border-2 border-[#3E2723] bg-white px-2 py-0.5 text-xs font-black text-[#3E2723]">
              目標: 10,000 pt
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-4xl font-black tabular-nums ${
                points <= 0 ? 'text-[#E53935]' : 'text-[#2E7D32]'
              }`}
            >
              {points.toLocaleString()}
            </span>
            <span className="text-sm font-black text-[#3E2723]">pt</span>
          </div>

          <div className="mt-4 h-5 w-full overflow-hidden rounded-full border-[3px] border-[#3E2723] bg-white p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FFD54F] to-[#2ECC71] transition-all duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* アーケード連打ボタンエリア（+100pt! フローティング演出） */}
        <div className="relative mt-8 pt-6 text-center">
          {/* フローティング +100pt! ポップアップ */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 overflow-visible">
            {popups.map((popup) => (
              <span
                key={popup.id}
                style={{ left: `${popup.xPercent}%` }}
                className="animate-float-up-pop absolute top-4 z-20 rounded-full border-2 border-[#3E2723] bg-[#FFD54F] px-3 py-1 text-base font-black text-[#3E2723] shadow-[0_2px_0_#3E2723]"
              >
                +100pt!
              </span>
            ))}
          </div>

          {!isGoalReached ? (
            <>
              <PopButton
                variant="amber"
                onClick={handleWorkClick}
                className="w-full py-6 text-lg sm:text-xl"
              >
                <Coins className="h-7 w-7" />
                <span>店内の雑用をこなす！（+100 pt）</span>
              </PopButton>
              <p className="mt-3 min-h-[22px] text-xs font-extrabold text-[#6D4C41]">
                {clickCount > 0
                  ? `✨ ${lastTaskMessage}（コンボ: ${clickCount}回）`
                  : 'ボタンを連打して稼ごう！'}
              </p>
            </>
          ) : (
            <div className="rounded-2xl border-[3px] border-[#3E2723] bg-[#E8F8F0] p-6 shadow-[0_4px_0_#3E2723]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-[#3E2723] bg-[#2ECC71] text-[#3E2723] shadow-[0_3px_0_#3E2723]">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-3 text-xl font-black text-[#3E2723]">
                軍資金 10,000pt 達成！
              </h2>
              <p className="mt-1 text-xs font-bold text-[#2E7D32]">
                お疲れ様でした！これでまたフリー卓に着席できます。
              </p>
              <PopButton
                variant="emerald"
                onClick={() => router.push('/')}
                className="mt-5 w-full py-3.5 text-sm"
              >
                雀荘ロビーへ戻って対局する！
              </PopButton>
            </div>
          )}
        </div>
      </PopCard>
    </div>
  );
}
