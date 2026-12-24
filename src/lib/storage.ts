import { ScholarKitVault, ThemeMode } from '../types';

export const VAULT_STORAGE_KEY = 'scholarkit_vault_v1';
export const MODE_STORAGE_KEY = 'scholarkit_data_mode_v1';
export const THEME_STORAGE_KEY = 'scholarkit_theme_v1';

export function loadSavedTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function applyThemeClass(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function loadSavedMode(): 'ephemeral' | 'vault' {
  try {
    const raw = window.localStorage.getItem(MODE_STORAGE_KEY);
    return raw === 'vault' ? 'vault' : 'ephemeral';
  } catch {
    return 'ephemeral';
  }
}

export function saveMode(mode: 'ephemeral' | 'vault'): void {
  try {
    if (mode === 'vault') {
      window.localStorage.setItem(MODE_STORAGE_KEY, 'vault');
    } else {
      window.localStorage.removeItem(MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadVaultFromStorage(): Partial<ScholarKitVault> | null {
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ScholarKitVault>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveVaultToStorage(vault: ScholarKitVault): boolean {
  try {
    window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    return true;
  } catch {
    return false;
  }
}

export function clearVaultStorage(): void {
  try {
    window.localStorage.removeItem(VAULT_STORAGE_KEY);
    window.localStorage.removeItem(MODE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
