-- 0001_create_players.sql
-- 初期テーブル設計: ゲストプレイヤーの所持リソース・戦績管理
-- 初期段階では認証（ログイン画面）を設けず、ブラウザ側で生成したUUIDを主キーとして使用する。

CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'ゲスト',
  points INTEGER NOT NULL DEFAULT 10000,
  chips INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  first_place_count INTEGER NOT NULL DEFAULT 0,
  second_place_count INTEGER NOT NULL DEFAULT 0,
  third_place_count INTEGER NOT NULL DEFAULT 0,
  fourth_place_count INTEGER NOT NULL DEFAULT 0,
  total_pt_diff INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- updated_at 自動更新トリガー
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_players_updated ON public.players;
CREATE TRIGGER on_players_updated
  BEFORE UPDATE ON public.players
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Row Level Security (RLS)
-- 初期フェーズはゲストUUIDベース（anonロール）で動作させるため、
-- playersテーブルに対する基本的なSELECT/INSERT/UPDATEポリシーを定義する。
-- 将来的な認証導入・サーバーサイド検証移行時にauth.uid()ベースへ置換する。
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon select players"
  ON public.players
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anon insert players"
  ON public.players
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon update players"
  ON public.players
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);
