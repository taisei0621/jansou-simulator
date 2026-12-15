'use client';

import { X } from 'lucide-react';
import { MAHJONG_RULES } from '@/lib/mahjong/rules';
import { PopButton } from './ui/PopPrimitives';

interface RuleModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function RuleModal({ isOpen, onClose }: RuleModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2723]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rule-modal-title"
    >
      <div className="w-full max-w-xl rounded-3xl border-4 border-[#3E2723] bg-[#FFFDF7] p-6 shadow-[0_8px_0_#3E2723]">
        <div className="mb-4 flex items-center justify-between border-b-[3px] border-[#3E2723]/20 pb-3">
          <h2 id="rule-modal-title" className="text-lg font-black text-[#3E2723]">
            🀄 フリー雀荘 はじめてガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-[#3E2723] bg-white p-1.5 text-[#3E2723] shadow-[0_2px_0_#3E2723] transition active:translate-y-0.5 active:shadow-none"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm font-medium leading-relaxed text-[#3E2723]">
          <p>
            フリー雀荘では、1人で来店しても店員さんが同じレートの卓へ案内してくれます。
            基本は<strong>4人打ち・半荘（東場＋南場）</strong>で、25,000点持ち・30,000点返しです。
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {(['A', 'B'] as const).map((ruleId) => {
              const rule = MAHJONG_RULES[ruleId];
              return (
                <div
                  key={rule.id}
                  className="rounded-2xl border-[3px] border-[#3E2723] bg-[#E8F8F0] p-3.5 shadow-[0_3px_0_#3E2723]"
                >
                  <p className="font-black text-[#1B5E20]">{rule.name}</p>
                  <p className="mt-1 text-xs font-bold text-[#2E7D32]">{rule.subtitle}</p>
                  <ul className="mt-2 space-y-1 text-xs font-bold text-[#3E2723]/80">
                    <li>・場代: {rule.gameFee}pt / 半荘</li>
                    <li>・トップ賞: {rule.topPrizeFee}pt（1着のみ）</li>
                    <li>・チップ: 1枚 {rule.chipValue}pt</li>
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border-[3px] border-[#3E2723] bg-[#FFF8E1] p-3.5 text-xs font-bold text-[#3E2723]">
            <p className="font-black text-[#E65100]">🔰 初心者の方も安心！</p>
            <p className="mt-1">
              「点数計算できないです」と事前に申告しておけば、アガリ時の点数申告を店員さんや同卓者がサポートしてくれます。
              まずは着席時に「お願いします！」と元気に挨拶しましょう。
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <PopButton variant="emerald" onClick={onClose} className="px-6 py-2.5 text-sm">
            わかりました！
          </PopButton>
        </div>
      </div>
    </div>
  );
}
