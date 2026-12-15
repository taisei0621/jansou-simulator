const GUEST_ID_STORAGE_KEY = 'jansou_guest_player_id';

/**
 * ブラウザ側でゲストプレイヤー用のUUIDを取得または新規生成して永続化する。
 */
export function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') {
    throw new Error('getOrCreateGuestId はブラウザ環境でのみ呼び出せます');
  }

  const existing = window.localStorage.getItem(GUEST_ID_STORAGE_KEY);
  if (existing && existing.length > 0) {
    return existing;
  }

  const newId = window.crypto.randomUUID();
  window.localStorage.setItem(GUEST_ID_STORAGE_KEY, newId);
  return newId;
}
