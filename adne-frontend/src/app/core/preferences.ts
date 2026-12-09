import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';

export const languages = [
  { code: 'es', name: 'Español', locale: 'es-CR' },
  { code: 'en', name: 'English', locale: 'en-US' },
  { code: 'zh', name: '简体中文', locale: 'zh-CN' },
  { code: 'pt', name: 'Português', locale: 'pt-BR' },
] as const;

type Language = typeof languages[number]['code'];
type Theme = 'light' | 'dark';

interface Preferences {
  language: Language;
  theme: Theme;
  scheduled: boolean;
  darkFrom: string;
  lightFrom: string;
}

const storageKey = 'adne.preferences';
const defaults: Preferences = { language: 'es', theme: 'light', scheduled: false, darkFrom: '18:00', lightFrom: '06:00' };
const validTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function loadPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Partial<Preferences>;
    return {
      language: languages.some(language => language.code === saved.language) ? saved.language! : defaults.language,
      theme: saved.theme === 'dark' ? 'dark' : defaults.theme,
      scheduled: saved.scheduled === true,
      darkFrom: validTime(saved.darkFrom) ? saved.darkFrom : defaults.darkFrom,
      lightFrom: validTime(saved.lightFrom) ? saved.lightFrom : defaults.lightFrom,
    };
  } catch {
    return { ...defaults };
  }
}

function localTime(): string {
  const date = new Date();
  return [date.getHours(), date.getMinutes()].map(value => String(value).padStart(2, '0')).join(':');
}

@Injectable({ providedIn: 'root' })
export class AppPreferences {
  private readonly document = inject(DOCUMENT);
  private readonly preferences = signal(loadPreferences());
  private readonly time = signal(localTime());
  readonly current = this.preferences.asReadonly();
  readonly language = computed(() => this.current().language);
  readonly locale = computed(() => languages.find(language => language.code === this.language())!.locale);
  readonly theme = computed(() => {
    const { darkFrom, lightFrom, scheduled, theme } = this.current();
    if (!scheduled || darkFrom === lightFrom) return theme;
    const now = this.time();
    const dark = darkFrom < lightFrom
      ? darkFrom <= now && now < lightFrom
      : darkFrom <= now || now < lightFrom;
    return dark ? 'dark' : 'light';
  });

  constructor() {
    const refresh = () => this.time.set(localTime());
    const interval = setInterval(refresh, 1000);
    this.document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(interval);
      this.document.removeEventListener('visibilitychange', refresh);
    });
    effect(() => {
      this.document.documentElement.dataset['theme'] = this.theme();
      this.document.documentElement.lang = this.language();
    });
  }

  update(change: Partial<Preferences>): void {
    if ((change.darkFrom !== undefined && !validTime(change.darkFrom))
      || (change.lightFrom !== undefined && !validTime(change.lightFrom))) return;
    this.preferences.update(preferences => ({ ...preferences, ...change }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(this.current()));
    } catch {
      // The current page can still use the preference when storage is unavailable.
    }
  }
}
