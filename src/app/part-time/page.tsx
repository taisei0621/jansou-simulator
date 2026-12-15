'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Briefcase, Coins, Sparkles } from 'lucide-react';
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
  '卓のラシャを綺麗に拭いた！',
  'おしぼりを人数分用意した！',
  '点棒ケースを整理した！',
  'お客様にドリンクを運んだ！',
  '灰皿をピカピカに交換した！',
] as const;

export default function PartTimePage() {
  const router = useRouter();
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [source, setSource] = useState<PersistenceSource>('local-fallback');
  const [points, setPoints] = useState<number>(0);
  const [clickCount, setClickCount] = useState<number>(0);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const guestIdRef = useRef<string | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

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
        <div className="max-w-md rounded-2xl border border-rose-500/50 bg-rose-950/60 p-6 text-center">
          <p className="font-bold text-rose-200">エラーが発生しました</p>
          <p className="mt-2 text-sm text-rose-100/80">{error}</p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
          >
            入店画面へ戻る
          </button>
        </div>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
          <p className="mt-4 text-sm text-emerald-200">バイトシフトを確認中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <button
        type="button"
        onClick={() => router.push('/')}
        className="mb-6 inline-flex items-center gap-2 text-sm text-emerald-300 transition hover:text-amber-300"
      >
        <ArrowLeft className="h-4 w-4" />
        雀荘ロビーへ戻る
      </button>

      <div className="rounded-3xl border border-amber-500/30 bg-emerald-950/90 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">雀荘アルバイト</h1>
              <p className="text-xs text-emerald-300">
                連打で業務をこなして軍資金 10,000pt を貯めよう！
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-900 px-3 py-1 text-[11px] font-medium text-emerald-200">
            {isSaving ? '保存中...' : source === 'supabase' ? 'Supabase保存済' : 'ローカル保存済'}
          </span>
        </div>

        {/* 所持pt & プログレスバー */}
        <div className="mt-6 rounded-2xl border border-emerald-800 bg-emerald-900/50 p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-emerald-300">現在の所持ポイント</span>
            <span className="text-xs text-emerald-300">目標: 10,000 pt</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-4xl font-black tabular-nums ${
                points <= 0 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {points.toLocaleString()}
            </span>
            <span className="text-sm font-bold text-emerald-200">pt</span>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-emerald-950">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* 連打ボタンエリア */}
        <div className="mt-8 text-center">
          {!isGoalReached ? (
            <>
              <button
                type="button"
                onClick={handleWorkClick}
                className="group relative inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 px-6 py-6 text-lg font-black text-emerald-950 shadow-xl transition hover:from-amber-300 hover:to-amber-400 active:translate-y-0.5 active:scale-[0.98]"
              >
                <Coins className="h-6 w-6 transition-transform group-active:rotate-12" />
                <span>店内の雑用をこなす（+100 pt）</span>
              </button>
              <p className="mt-3 min-h-[20px] text-xs text-emerald-200">
                {clickCount > 0 ? `${lastTaskMessage}（+100pt獲得）` : 'ボタンを連打して稼ごう！'}
              </p>
            </>
          ) : (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-900/50 p-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-white">
                軍資金 10,000pt 達成！
              </h2>
              <p className="mt-1 text-xs text-emerald-200">
                お疲れ様でした！これでまたフリー卓に着席できます。
              </p>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-extrabold text-emerald-950 transition hover:bg-emerald-400"
              >
                雀荘ロビーへ戻って対局する
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
