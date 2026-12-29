type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function chooseEvent(ids: string[], preferred: string) {
  return ids.includes(preferred) ? preferred : (ids[0] ?? "");
}
export function eventPreference(
  uid: string,
  value?: string,
  storage?: StorageLike,
) {
  const key = "viajajunto:evento:" + uid;
  try {
    const store = storage ?? window.localStorage;
    if (value === undefined) return store.getItem(key) ?? "";
    if (value) store.setItem(key, value);
    else store.removeItem(key);
  } catch {
    /* O navegador pode desativar o armazenamento. */
  }
  return "";
}
