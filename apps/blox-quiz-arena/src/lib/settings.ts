import { useSyncExternalStore } from 'react';

export type Graphics = 'low' | 'normal' | 'high';
export type Settings = { sensitivity: number; graphics: Graphics };

const KEY = 'blox-games-settings';
const DEFAULTS: Settings = { sensitivity: 1, graphics: 'normal' };
const listeners = new Set<() => void>();
let cache: Settings | null = null;

export function getSettings(): Settings {
  if (typeof window === 'undefined') return DEFAULTS;
  if (!cache) {
    try { cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { cache = DEFAULTS; }
  }
  return cache!;
}

export function saveSettings(patch: Partial<Settings>) {
  cache = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach(l => l());
}

export function useSettings() {
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    getSettings,
    () => DEFAULTS,
  );
}
