'use client';

import { useEffect, useState } from 'react';
import { EntranceFlow } from '@/components/EntranceFlow';
import { getOrCreateGuestId } from '@/lib/player/guest-id';
import {
  fetchOrCreateGuestPlayer,
  type PersistenceSource,
} from '@/lib/player/player-repository';
import type { PlayerProfile } from '@/types/player';

export default function HomePage() {
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [source, setSource] = useState<PersistenceSource>('local-fallback');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const guestId = getOrCreateGuestId();
        const result = await fetchOrCreateGuestPlayer(guestId);
        if (!active) return;
        setPlayer(result.player);
        setSource(result.source);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : '読み込みに失敗しました');
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-rose-500/50 bg-rose-950/60 p-6 text-center">
          <p className="font-bold text-rose-200">エラーが発生しました</p>
          <p className="mt-2 text-sm text-rose-100/80">{error}</p>
        </div>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
          <p className="mt-4 text-sm text-emerald-200">雀荘へ入店中...</p>
        </div>
      </div>
    );
  }

  return <EntranceFlow player={player} source={source} />;
}
