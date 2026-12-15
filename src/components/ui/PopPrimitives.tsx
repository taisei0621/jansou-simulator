'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonColorVariant = 'amber' | 'emerald' | 'sky' | 'rose' | 'white';

const BUTTON_COLOR_STYLES: Record<ButtonColorVariant, string> = {
  amber: 'bg-[#FFD54F] hover:bg-[#FFE082] text-[#3E2723]',
  emerald: 'bg-[#2ECC71] hover:bg-[#40D47E] text-[#3E2723]',
  sky: 'bg-[#4FC3F7] hover:bg-[#81D4FA] text-[#3E2723]',
  rose: 'bg-[#FF7043] hover:bg-[#FF8A65] text-white',
  white: 'bg-white hover:bg-[#FFF8E1] text-[#3E2723]',
};

/**
 * 2Dゲーム調の濃茶色輪郭線＋ベタ影付きカード
 */
export function PopCard({
  children,
  className = '',
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border-[3px] border-[#3E2723] bg-white shadow-[0_5px_0_#3E2723] ${className}`}
    >
      {children}
    </div>
  );
}

interface PopButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonColorVariant;
  readonly children: ReactNode;
}

/**
 * 押すと下に沈む2Dゲーム調ボタン
 */
export function PopButton({
  variant = 'amber',
  children,
  className = '',
  disabled,
  ...props
}: PopButtonProps) {
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border-[3px] border-[#3E2723] font-extrabold transition-all duration-100 ${
        disabled
          ? 'cursor-not-allowed bg-stone-200 text-stone-400 shadow-[0_2px_0_#3E2723]'
          : `${BUTTON_COLOR_STYLES[variant]} shadow-[0_4px_0_#3E2723] active:translate-y-1 active:shadow-none`
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface CharacterPortraitProps {
  readonly name: string;
  readonly roleLabel?: string;
  readonly emoji: string;
  /** 将来的に自作立ち絵イラストに差し替えるための画像パス */
  readonly imageSrc?: string;
  readonly badgeText?: string;
  readonly badgeClassName?: string;
  readonly accentBg?: string;
  readonly size?: 'sm' | 'md' | 'lg';
}

const PORTRAIT_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-12 w-12 text-2xl',
  md: 'h-16 w-16 text-3xl',
  lg: 'h-24 w-24 text-5xl',
};

/**
 * 店員・CPUキャラクターの立ち絵／アバター枠コンポーネント。
 * imageSrc を渡すだけで絵文字プレースホルダーからイラスト画像へ差し替え可能。
 */
export function CharacterPortrait({
  name,
  roleLabel,
  emoji,
  imageSrc,
  badgeText,
  badgeClassName = 'bg-[#FFD54F] text-[#3E2723]',
  accentBg = 'bg-[#FFF3CD]',
  size = 'md',
}: CharacterPortraitProps) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative">
        <div
          className={`flex items-center justify-center overflow-hidden rounded-2xl border-[3px] border-[#3E2723] shadow-[0_3px_0_#3E2723] ${accentBg} ${PORTRAIT_SIZES[size]}`}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageSrc} alt={name} className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true">{emoji}</span>
          )}
        </div>
        {badgeText && (
          <span
            className={`absolute -right-2 -top-2 rounded-full border-2 border-[#3E2723] px-2 py-0.5 text-[10px] font-black shadow-sm ${badgeClassName}`}
          >
            {badgeText}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs font-black text-[#3E2723]">{name}</p>
      {roleLabel && <p className="text-[10px] font-bold text-[#6D4C41]">{roleLabel}</p>}
    </div>
  );
}

/**
 * 2Dノベル・RPG風の画面下部メッセージウィンドウ
 */
export function DialogueWindow({
  speakerName,
  speakerBadgeColor = 'bg-[#FFD54F]',
  message,
  children,
}: {
  readonly speakerName: string;
  readonly speakerBadgeColor?: string;
  readonly message: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className="relative mt-4 rounded-2xl border-4 border-[#3E2723] bg-white p-5 pt-7 shadow-[0_6px_0_#3E2723]">
      <div
        className={`absolute -top-4 left-5 rounded-xl border-[3px] border-[#3E2723] px-4 py-1 text-xs font-black text-[#3E2723] shadow-[0_2px_0_#3E2723] ${speakerBadgeColor}`}
      >
        {speakerName}
      </div>
      <p className="text-base font-extrabold leading-relaxed text-[#3E2723] sm:text-lg">
        {message}
      </p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
