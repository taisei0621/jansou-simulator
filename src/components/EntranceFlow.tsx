'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Briefcase, CheckCircle2, HelpCircle, Sparkles } from 'lucide-react';
import { DRINK_MENU, MAHJONG_RULES } from '@/lib/mahjong/rules';
import type { PersistenceSource } from '@/lib/player/player-repository';
import type { PlayerProfile } from '@/types/player';
import type { RuleId } from '@/types/rule';
import { RuleModal } from './RuleModal';
import {
  CharacterPortrait,
  DialogueWindow,
  PopButton,
  PopCard,
} from './ui/PopPrimitives';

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
  const selectedDrink = DRINK_MENU.find((d) => d.id === selectedDrinkId) ?? DRINK_MENU[0];

  const handleStartGame = () => {
    if (isBroke) return;
    const params = new URLSearchParams({
      rule: selectedRule,
      drink: selectedDrinkId,
      beginner: cannotCountScore ? '1' : '0',
    });
    router.push(`/table?${params.toString()}`);
  };

  const clerkMessage = isBroke
    ? '「おっと、所持ポイントが足りないようです！まずは店内のバイトで軍資金を稼いでから遊びましょう！」'
    : cannotCountScore
      ? `「${activeRule.name} と ${selectedDrink?.name ?? 'ドリンク'} ですね！点数計算も私にお任せください。準備ができたら『お願いします！』で卓へご案内します！」`
      : '「いらっしゃいませ！本日のレートとサービスドリンクはいかがなさいますか？」';

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      {/* 上部 2Dゲーム HUD：店舗タイトル＋プレイヤー所持リソース */}
      <PopCard className="mb-6 bg-[#FFF8E1] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg border-2 border-[#3E2723] bg-[#2ECC71] px-2.5 py-0.5 text-[11px] font-black text-[#3E2723]">
                雀荘ひだまり
              </span>
              <span className="rounded-lg border-2 border-[#3E2723] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#3E2723]">
                {source === 'supabase' ? '☁️ Supabase同期中' : '💾 ローカル保存'}
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[#3E2723]">
              フリー雀荘ロビー 🀄
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border-[3px] border-[#3E2723] bg-white px-4 py-2 text-right shadow-[0_3px_0_#3E2723]">
              <p className="text-[10px] font-black text-[#6D4C41]">所持ポイント</p>
              <p
                className={`text-xl font-black tabular-nums ${
                  isBroke ? 'text-[#E53935]' : 'text-[#2E7D32]'
                }`}
              >
                {player.points.toLocaleString()} pt
              </p>
            </div>

            <div className="rounded-xl border-[3px] border-[#3E2723] bg-white px-4 py-2 text-right shadow-[0_3px_0_#3E2723]">
              <p className="text-[10px] font-black text-[#6D4C41]">チップ / 戦績</p>
              <p className="text-sm font-black text-[#3E2723] tabular-nums">
                🪙 {player.chips}枚 ・ {player.gamesPlayed}半荘
              </p>
              <p className="text-[11px] font-bold text-[#6D4C41] tabular-nums">
                ({player.rankCounts.first}-{player.rankCounts.second}-{player.rankCounts.third}-
                {player.rankCounts.fourth})
              </p>
            </div>
          </div>
        </div>
      </PopCard>

      {/* 所持金不足時のバイト誘導ウィンドウ */}
      {isBroke && (
        <PopCard className="mb-6 bg-[#FFEBEE] p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#D32F2F]" />
              <div>
                <h2 className="font-black text-[#B71C1C]">
                  所持ポイントが不足しています（{player.points.toLocaleString()} pt）
                </h2>
                <p className="mt-1 text-sm font-bold text-[#3E2723]">
                  バイト連打ミニゲームで最大 10,000pt まで稼いで再挑戦しよう！
                </p>
              </div>
            </div>
            <PopButton
              variant="rose"
              onClick={() => router.push('/part-time')}
              className="shrink-0 px-5 py-3 text-sm"
            >
              <Briefcase className="h-4 w-4" />
              バイト画面へ行く！
            </PopButton>
          </div>
        </PopCard>
      )}

      {/* 2Dノベル・RPG風キャラクターステージ */}
      <div className="rounded-3xl border-4 border-[#3E2723] bg-gradient-to-b from-[#E8F8F0] via-[#FFFDF7] to-[#F5E6CA] p-5 shadow-[0_6px_0_#3E2723]">
        <div className="flex flex-col items-center justify-center py-2">
          <CharacterPortrait
            name="店員（ケンジ）"
            roleLabel="雀荘ひだまり スタッフ"
            emoji="💁‍♂️"
            badgeText="受付中"
            badgeClassName="bg-[#2ECC71] text-[#3E2723]"
            accentBg="bg-[#FFF8E1]"
            size="lg"
          />
        </div>

        {/* 画面下部の会話ウィンドウ */}
        <DialogueWindow speakerName="店員 ケンジ" message={clerkMessage}>
          {/* レート選択ボタン */}
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-black text-[#6D4C41]">1. 本日のレートを選択</p>
              <div className="grid gap-3 md:grid-cols-3">
                {(['A', 'B'] as const).map((ruleId) => {
                  const rule = MAHJONG_RULES[ruleId];
                  const isSelected = selectedRule === ruleId;
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => setSelectedRule(ruleId)}
                      className={`flex flex-col justify-between rounded-2xl border-[3px] border-[#3E2723] p-4 text-left transition-all duration-100 active:translate-y-1 active:shadow-none ${
                        isSelected
                          ? 'bg-[#2ECC71] shadow-[0_4px_0_#3E2723]'
                          : 'bg-[#FFFDF7] shadow-[0_4px_0_#3E2723] hover:bg-[#FFF8E1]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-base font-black text-[#3E2723]">{rule.name}</span>
                          {isSelected && <CheckCircle2 className="h-5 w-5 text-[#3E2723]" />}
                        </div>
                        <p className="mt-1 text-xs font-extrabold text-[#3E2723]/80">
                          {rule.subtitle}
                        </p>
                        <p className="mt-2 text-xs font-bold leading-relaxed text-[#3E2723]/80">
                          {rule.description}
                        </p>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setIsRuleModalOpen(true)}
                  className="flex flex-col items-start justify-center gap-2 rounded-2xl border-[3px] border-[#3E2723] bg-[#4FC3F7] p-4 text-left shadow-[0_4px_0_#3E2723] transition-all duration-100 hover:bg-[#81D4FA] active:translate-y-1 active:shadow-none"
                >
                  <div className="flex items-center gap-2 font-black text-[#3E2723]">
                    <HelpCircle className="h-5 w-5" />
                    <span>初めてなんです！</span>
                  </div>
                  <p className="text-xs font-bold text-[#3E2723]/90">
                    フリー雀荘の流れやルールをわかりやすく説明します。
                  </p>
                </button>
              </div>
            </div>

            {/* ドリンク選択 */}
            <div>
              <p className="mb-2 text-xs font-black text-[#6D4C41]">
                2. サービスドリンクを選択（卓上に表示）
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {DRINK_MENU.map((drink) => {
                  const isSelected = selectedDrinkId === drink.id;
                  return (
                    <button
                      key={drink.id}
                      type="button"
                      onClick={() => setSelectedDrinkId(drink.id)}
                      className={`rounded-2xl border-[3px] border-[#3E2723] p-3 text-left shadow-[0_4px_0_#3E2723] transition-all duration-100 active:translate-y-1 active:shadow-none ${
                        isSelected ? 'bg-[#FFD54F]' : 'bg-white hover:bg-[#FFF8E1]'
                      }`}
                    >
                      <div className="text-2xl">{drink.emoji}</div>
                      <p className="mt-1.5 text-sm font-black text-[#3E2723]">{drink.name}</p>
                      <p className="mt-0.5 text-[11px] font-bold text-[#6D4C41]">{drink.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 申告トグル & 着席ボタン */}
            <div className="flex flex-col gap-4 border-t-[3px] border-[#3E2723]/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setCannotCountScore((prev) => !prev)}
                aria-pressed={cannotCountScore}
                className={`inline-flex items-center gap-2 rounded-xl border-[3px] border-[#3E2723] px-4 py-2.5 text-xs font-black shadow-[0_3px_0_#3E2723] transition-all duration-100 active:translate-y-0.5 active:shadow-none ${
                  cannotCountScore ? 'bg-[#4FC3F7] text-[#3E2723]' : 'bg-white text-[#3E2723]'
                }`}
              >
                <span>{cannotCountScore ? '✅' : '⬜'}</span>
                <span>「点数計算できないです」と申告する</span>
              </button>

              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <PopButton
                  variant="amber"
                  disabled={isBroke}
                  onClick={handleStartGame}
                  className="px-8 py-4 text-base"
                >
                  <Sparkles className="h-5 w-5" />
                  「お願いします！」（対局へ）
                </PopButton>

                {!isBroke && player.points < 10000 && (
                  <button
                    type="button"
                    onClick={() => router.push('/part-time')}
                    className="text-xs font-black text-[#1B5E20] underline underline-offset-4 hover:text-[#3E2723]"
                  >
                    先にバイトで10,000ptまで稼ぐ →
                  </button>
                )}
              </div>
            </div>
          </div>
        </DialogueWindow>
      </div>

      <RuleModal isOpen={isRuleModalOpen} onClose={() => setIsRuleModalOpen(false)} />
    </div>
  );
}
