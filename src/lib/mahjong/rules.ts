import type { CpuProfile } from '@/types/game';
import type { DrinkOption, MahjongRule, RuleId } from '@/types/rule';

export const MAHJONG_RULES: Record<RuleId, MahjongRule> = {
  A: {
    id: 'A',
    name: 'Aルール（テンピン）',
    subtitle: '1.0 / ウマ 10-20 / チップ500pt',
    description: 'フリー雀荘の王道レート。25,000点持ち30,000点返し、ウマ10-20、赤ドラあり・チップ1枚500pt。',
    startingScore: 25000,
    returnScore: 30000,
    uma: [20, 10],
    ratePerPt: 100,
    gameFee: 600,
    topPrizeFee: 200,
    chipValue: 500,
    minimumEntryPoints: 0,
  },
  B: {
    id: 'B',
    name: 'Bルール（テンゴ）',
    subtitle: '0.5 / ウマ 5-10 / チップ100pt',
    description: '初心者やリハビリにも優しいソフトレート。25,000点持ち30,000点返し、ウマ5-10、チップ1枚100pt。',
    startingScore: 25000,
    returnScore: 30000,
    uma: [10, 5],
    ratePerPt: 50,
    gameFee: 400,
    topPrizeFee: 100,
    chipValue: 100,
    minimumEntryPoints: 0,
  },
};

export const DRINK_MENU: readonly DrinkOption[] = [
  { id: 'oolong', name: 'ウーロン茶（氷入り）', emoji: '🍵', tagline: '雀荘のド定番。冷静な判断力に。' },
  { id: 'coffee', name: 'ホットコーヒー', emoji: '☕', tagline: '深夜の東風・半荘に効く一杯。' },
  { id: 'cola', name: 'キンキンのコーラ', emoji: '🥤', tagline: 'リーチ後のテンションを上げる炭酸。' },
  { id: 'energy', name: 'エナジードリンク', emoji: '⚡', tagline: 'ラス前からの逆転に賭けるあなたへ。' },
];

export const CPU_POOL: readonly CpuProfile[] = [
  {
    id: 'cpu-tanaka',
    name: 'タナカさん',
    title: '陽気な常連',
    strength: 'weak',
    strengthLabel: '弱い',
    avatarEmoji: '😄',
    catchphrase: '「おっ、今日は調子よさそうだね〜！」',
  },
  {
    id: 'cpu-suzuki',
    name: 'スズキさん',
    title: '仕事帰りの会社員',
    strength: 'normal',
    strengthLabel: '普通',
    avatarEmoji: '👔',
    catchphrase: '「2着キープで堅実にいきますよ」',
  },
  {
    id: 'cpu-kurokawa',
    name: 'クロカワ',
    title: '門前の鬼',
    strength: 'strong',
    strengthLabel: '強い',
    avatarEmoji: '🕶️',
    catchphrase: '「その鳴き、読めてるよ」',
  },
  {
    id: 'cpu-reiko',
    name: 'レイコプロ',
    title: '団体所属女流プロ',
    strength: 'pro',
    strengthLabel: 'プロ',
    avatarEmoji: '🦊',
    catchphrase: '「よろしくお願いします。いい半荘にしましょう」',
  },
  {
    id: 'cpu-mori',
    name: 'モリくん',
    title: '学生バイト',
    strength: 'weak',
    strengthLabel: '弱い',
    avatarEmoji: '🧢',
    catchphrase: '「とりあえず全ツッパでいきます！」',
  },
  {
    id: 'cpu-sato',
    name: 'サトウさん',
    title: '守備派のベテラン',
    strength: 'strong',
    strengthLabel: '強い',
    avatarEmoji: '🧔',
    catchphrase: '「放銃しないのが一番の近道さ」',
  },
];

/**
 * CPUプールから重複なしでランダムに3人を選出する。
 */
export function pickRandomCpus(pool: readonly CpuProfile[] = CPU_POOL): readonly [CpuProfile, CpuProfile, CpuProfile] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    const swap = copy[j];
    if (temp !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = temp;
    }
  }
  const [first, second, third] = copy;
  if (!first || !second || !third) {
    throw new Error('CPUプールには最低3人の定義が必要です');
  }
  return [first, second, third];
}
