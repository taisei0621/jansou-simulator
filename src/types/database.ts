/**
 * Supabase データベーススキーマに対応する厳格なTypeScript型定義。
 * 将来的に `supabase gen types typescript` で自動生成した型に差し替え可能な形式を維持する。
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      players: {
        Row: {
          id: string;
          display_name: string;
          points: number;
          chips: number;
          games_played: number;
          first_place_count: number;
          second_place_count: number;
          third_place_count: number;
          fourth_place_count: number;
          total_pt_diff: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          points?: number;
          chips?: number;
          games_played?: number;
          first_place_count?: number;
          second_place_count?: number;
          third_place_count?: number;
          fourth_place_count?: number;
          total_pt_diff?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          points?: number;
          chips?: number;
          games_played?: number;
          first_place_count?: number;
          second_place_count?: number;
          third_place_count?: number;
          fourth_place_count?: number;
          total_pt_diff?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type PlayerRow = Database['public']['Tables']['players']['Row'];
export type PlayerInsert = Database['public']['Tables']['players']['Insert'];
export type PlayerUpdate = Database['public']['Tables']['players']['Update'];
