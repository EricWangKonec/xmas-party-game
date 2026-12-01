import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import zhHans from './locales/zh-Hans.json';
import zhHant from './locales/zh-Hant.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';
import vi from './locales/vi.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import fil from './locales/fil.json';
import id from './locales/id.json';
import hi from './locales/hi.json';

// 语言列表：显示用各自的母语名称
export const LANGUAGES = [
  { code: 'zh-Hans', label: '简体中文' },
  { code: 'zh-Hant', label: '繁體中文' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'pt', label: 'Português' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'fil', label: 'Filipino' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'hi', label: 'हिन्दी' },
];
const CODES = LANGUAGES.map((l) => l.code);
const KEY = 'xs_lang';

function detect() {
  try { const saved = localStorage.getItem(KEY); if (saved && CODES.includes(saved)) return saved; } catch {}
  for (const raw of navigator.languages ?? [navigator.language]) {
    const l = String(raw).toLowerCase();
    if (l.startsWith('zh')) return /hant|tw|hk|mo/.test(l) ? 'zh-Hant' : 'zh-Hans';
    const base = l.split('-')[0];
    if (base === 'tl' || base === 'fil') return 'fil';
    if (base === 'in') return 'id'; // 老设备上印尼语是 in
    if (CODES.includes(base)) return base;
  }
  return 'en';
}

export const i18n = createI18n({
  legacy: false,
  locale: detect(),
  fallbackLocale: 'en',
  messages: { en, 'zh-Hans': zhHans, 'zh-Hant': zhHant, es, fr, pt, vi, ja, ko, fil, id, hi },
});

export function setLanguage(code) {
  i18n.global.locale.value = code;
  document.documentElement.lang = code;
  try { localStorage.setItem(KEY, code); } catch {}
}
document.documentElement.lang = i18n.global.locale.value;
