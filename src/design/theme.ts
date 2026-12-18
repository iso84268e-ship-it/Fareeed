import type { ThemeId } from '../types';

export type SakinaThemeMode = 'system' | 'light' | 'dark' | 'oled' | 'sunset' | 'emerald';

export type ResolvedSakinaTheme =
  | 'sakina_light'
  | 'sakina_dark'
  | 'sakina_oled'
  | 'sakina_sunset'
  | 'emerald_garden';

export const SAKINA_THEME_OPTIONS: Array<{
  id: SakinaThemeMode;
  label: string;
  description: string;
}> = [
  { id: 'system', label: 'تلقائي', description: 'يتبع مظهر النظام تلقائيًا' },
  { id: 'light', label: 'نهاري', description: 'رق دافئ مريح للقراءة الطويلة' },
  { id: 'dark', label: 'ليلي', description: 'حبر داكن هادئ للإضاءة الخافتة' },
  { id: 'oled', label: 'داكن OLED', description: 'أسود خالص لتوفير البطارية ليلاً' },
  { id: 'sunset', label: 'غسق', description: 'دفء الشفق الهادئ قبل العشاء' },
  { id: 'emerald', label: 'روضة', description: 'أوراق زمردية ناعمة ومريحة' },
];

export const THEME_META_COLOR: Record<ResolvedSakinaTheme, string> = {
  sakina_light: '#0E5A4A',
  sakina_dark: '#111412',
  sakina_oled: '#000000',
  sakina_sunset: '#1A1215',
  emerald_garden: '#17594A',
};

export function mapLegacyThemeToSakina(
  themeId: ThemeId | SakinaThemeMode | string | undefined
): SakinaThemeMode {
  switch (themeId) {
    case 'mihrab_night':
    case 'dark':
    case 'sakina_dark':
      return 'dark';
    case 'sakina_oled':
    case 'oled':
      return 'oled';
    case 'sakina_sunset':
    case 'sunset':
      return 'sunset';
    case 'emerald_garden':
    case 'emerald':
      return 'emerald';
    case 'living_horizon':
    case 'system':
      return 'system';
    case 'dawn_manuscript':
    case 'light':
    case 'sakina_light':
    default:
      return 'light';
  }
}

export function resolveThemeFromMode(
  mode: SakinaThemeMode | ThemeId | string,
  prefersDark?: boolean
): ResolvedSakinaTheme {
  const normalized = mapLegacyThemeToSakina(mode);
  if (normalized === 'dark') return 'sakina_dark';
  if (normalized === 'oled') return 'sakina_oled';
  if (normalized === 'sunset') return 'sakina_sunset';
  if (normalized === 'emerald') return 'emerald_garden';
  if (normalized === 'system') {
    const sysDark =
      prefersDark ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    return sysDark ? 'sakina_dark' : 'sakina_light';
  }
  return 'sakina_light';
}

export function isDarkResolvedTheme(theme: ResolvedSakinaTheme): boolean {
  return theme === 'sakina_dark' || theme === 'sakina_oled' || theme === 'sakina_sunset';
}

export function applySakinaTheme(mode: SakinaThemeMode | ThemeId | string): ResolvedSakinaTheme {
  const resolved = resolveThemeFromMode(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-mode', isDarkResolvedTheme(resolved) ? 'dark' : 'light');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[resolved]);
    }
  }
  return resolved;
}
