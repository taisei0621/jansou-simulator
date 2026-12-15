'use client';

import { X } from 'lucide-react';
import { MAHJONG_RULES } from '@/lib/mahjong/rules';

interface RuleModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function RuleModal({ isOpen, onClose }: RuleModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rule-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
          <h2 id="rule-modal-title" className="text-lg font-extrabold text-emerald-800">
            フリー雀荘 はじめてガイド
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-stone-700">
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
                  className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5"
                >
                  <p className="font-bold text-emerald-900">{rule.name}</p>
                  <p className="mt-1 text-xs font-medium text-emerald-700">{rule.subtitle}</p>
                  <ul className="mt-2 space-y-1 text-xs text-stone-600">
                    <li>・場代: {rule.gameFee}pt / 半荘</li>
                    <li>・トップ賞: {rule.topPrizeFee}pt（1着のみ）</li>
                    <li>・チップ: 1枚 {rule.chipValue}pt</li>
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <p className="font-bold text-amber-800">🔰 初心者の方も安心</p>
            <p className="mt-1">
              「点数計算できないです」と事前に申告しておけば、和了時の点数申告を店員さんや同卓者がサポートしてくれます。
              まずは着席時に「お願いします！」と挨拶してスタートしましょう。
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-emerald-500"
          >
            理解しました
          </button>
        </div>
      </div>
    </div>
  );
}
