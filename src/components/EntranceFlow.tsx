'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Briefcase, CheckCircle2, HelpCircle, Sparkles } from 'lucide-react';
import { DRINK_MENU, MAHJONG_RULES } from '@/lib/mahjong/rules';
import type { PersistenceSource } from '@/lib/player/player-repository';
import type { PlayerProfile } from '@/types/player';
import type { RuleId } from '@/types/rule';
import { RuleModal } from './RuleModal';

interface EntranceFlowProps {
  readonly player: PlayerProfile;
  readonly source: PersistenceSource;
}

export function EntranceFlow({ player, source }: EntranceFlowProps) {
  const router = useRouter();
  const [selectedRule, setSelectedRule] = useState<RuleId>('B');
  const [selectedDrinkId, setSelectedDrinkId] = useState<string>(DRINK_MENU[0]?.id ?? 'oolong');
  const [cannotCountScore, setCannotCountScore] = useState<boolean>(false);
  const [isRuleModalOpen, setIsRuleModalOpen] = useState<boolean>(false);

  const isBroke = player.points <= 0;
  const activeRule = MAHJONG_RULES[selectedRule];

  const handleStartGame = () => {
    if (isBroke) return;
    const params = new URLSearchParams({
      rule: selectedRule,
      drink: selectedDrinkId,
      beginner: cannotCountScore ? '1' : '0',
    });
    router.push(`/table?${params.toString()}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* ヘッダー：プレイヤー所持pt & 戦績 */}
      <header className="mb-8 rounded-2xl border border-amber-500/30 bg-emerald-950/90 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                Free Mahjong Parlor
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  source === 'supabase'
                    ? 'bg-emerald-800/80 text-emerald-200'
                    : 'bg-amber-900/70 text-amber-200'
                }`}
              >
                {source === 'supabase' ? 'Supabase同期中' : 'ローカル保存モード'}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
              雀荘「緑一色」へようこそ
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-emerald-800 bg-emerald-900/60 px-4 py-2 text-right">
              <p className="text-[11px] text-emerald-300">所持ポイント</p>
              <p
                className={`text-xl font-black tabular-nums ${
                  isBroke ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {player.points.toLocaleString()} pt
              </p>
            </div>
            <div className="rounded-xl border border-emerald-800 bg-emerald-900/60 px-4 py-2 text-right">
              <p className="text-[11px] text-emerald-300">チップ / 戦績</p>
              <p className="text-sm font-bold text-white tabular-nums">
                {player.chips}枚 ・ {player.gamesPlayed}半荘
              </p>
              <p className="text-[11px] text-emerald-300 tabular-nums">
                ({player.rankCounts.first}-{player.rankCounts.second}-{player.rankCounts.third}-
                {player.rankCounts.fourth})
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* 所持金不足時のバイト誘導バナー */}
      {isBroke && (
        <section className="mb-8 rounded-2xl border-2 border-rose-500/70 bg-rose-950/60 p-5 shadow-lg">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-400" />
              <div>
                <h2 className="font-bold text-rose-200">
                  所持ポイントが不足しています（{player.points.toLocaleString()} pt）
                </h2>
                <p className="mt-1 text-sm text-rose-100/90">
                  このままでは卓に着席できません。店内のアルバイトで資金（最大10,000pt）を稼いでから再挑戦しましょう！
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push('/part-time')}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-rose-400"
            >
              <Briefcase className="h-4 w-4" />
              バイト画面へ行く
            </button>
          </div>
        </section>
      )}

      {/* 入店〜着席の会話フロー */}
      <main className="space-y-6">
        {/* Step 1: 店員との会話 & ルール選択 */}
        <section className="rounded-2xl border border-emerald-800 bg-emerald-950/80 p-6 shadow-lg">
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-800/80 bg-emerald-900/50 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xl">
              💁‍♂️
            </div>
            <div>
              <p className="text-xs font-bold text-amber-300">店員（メンバー）</p>
              <p className="mt-0.5 text-base font-medium text-white">
                「いらっしゃいませ！本日のレートはいかがなさいますか？」
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {(['A', 'B'] as const).map((ruleId) => {
              const rule = MAHJONG_RULES[ruleId];
              const isSelected = selectedRule === ruleId;
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => setSelectedRule(ruleId)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/50'
                      : 'border-emerald-800 bg-emerald-900/40 hover:border-emerald-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-300">{rule.name}</span>
                      {isSelected && <CheckCircle2 className="h-4 w-4 text-amber-400" />}
                    </div>
                    <p className="mt-1 text-xs font-medium text-emerald-200">{rule.subtitle}</p>
                    <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                      {rule.description}
                    </p>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setIsRuleModalOpen(true)}
              className="flex flex-col justify-center items-start gap-2 rounded-xl border border-dashed border-emerald-600 bg-emerald-900/25 p-4 text-left transition hover:border-amber-400 hover:bg-emerald-900/50"
            >
              <div className="flex items-center gap-2 font-bold text-emerald-200">
                <HelpCircle className="h-5 w-5 text-amber-400" />
                <span>初めてなんです</span>
              </div>
              <p className="text-xs text-emerald-200/80">
                フリー雀荘の流れやA/Bルールの違いを店員がわかりやすく説明します。
              </p>
            </button>
          </div>
        </section>

        {/* Step 2: ドリンク選択 */}
        <section className="rounded-2xl border border-emerald-800 bg-emerald-950/80 p-6 shadow-lg">
          <h2 className="mb-1 text-base font-bold text-white">
            2. 卓上ドリンクをお選びください（サービス）
          </h2>
          <p className="mb-4 text-xs text-emerald-300">
            選んだドリンクは対局中の卓上に表示されます。
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DRINK_MENU.map((drink) => {
              const isSelected = selectedDrinkId === drink.id;
              return (
                <button
                  key={drink.id}
                  type="button"
                  onClick={() => setSelectedDrinkId(drink.id)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/50'
                      : 'border-emerald-800 bg-emerald-900/40 hover:border-emerald-600'
                  }`}
                >
                  <div className="text-2xl">{drink.emoji}</div>
                  <p className="mt-2 text-sm font-bold text-white">{drink.name}</p>
                  <p className="mt-1 text-[11px] text-emerald-200/80">{drink.tagline}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: 点数計算申告トグル & 着席挨拶 */}
        <section className="rounded-2xl border border-emerald-800 bg-emerald-950/80 p-6 shadow-lg">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-white">3. 事前の申告・着席の挨拶</h2>
              <p className="mt-1 text-xs text-emerald-300">
                選択中のルール: <strong className="text-amber-300">{activeRule.name}</strong>
              </p>
              <button
                type="button"
                onClick={() => setCannotCountScore((prev) => !prev)}
                aria-pressed={cannotCountScore}
                className={`mt-3 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  cannotCountScore
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-emerald-700 bg-emerald-900/50 text-emerald-200 hover:border-emerald-500'
                }`}
              >
                <span>{cannotCountScore ? '✅' : '⬜'}</span>
                <span>「点数計算できないです」と申告する</span>
              </button>
              {cannotCountScore && (
                <p className="mt-2 text-xs text-sky-300">
                  店員：「かしこまりました！アガった時は私が点数をお伝えしますのでご安心ください。」
                </p>
              )}
            </div>

            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              <button
                type="button"
                disabled={isBroke}
                onClick={handleStartGame}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-7 py-4 text-base font-extrabold shadow-lg transition ${
                  isBroke
                    ? 'cursor-not-allowed bg-stone-700 text-stone-400'
                    : 'bg-amber-500 text-emerald-950 hover:bg-amber-400 active:scale-[0.98]'
                }`}
              >
                <Sparkles className="h-5 w-5" />
                「お願いします！」（対局へ）
              </button>

              {!isBroke && player.points < 10000 && (
                <button
                  type="button"
                  onClick={() => router.push('/part-time')}
                  className="text-xs text-emerald-300 underline underline-offset-4 hover:text-amber-300"
                >
                  先にバイトで10,000ptまで補充する →
                </button>
              )}
            </div>
          </div>
        </section>
      </main>

      <RuleModal isOpen={isRuleModalOpen} onClose={() => setIsRuleModalOpen(false)} />
    </div>
  );
}
