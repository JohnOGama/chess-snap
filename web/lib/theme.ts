/** Light or dark app theme. Saved in localStorage; with nothing saved it follows the system. */
export type Theme = 'light' | 'dark';
export const THEME_KEY = 'chess-snap-theme';

/** Runs in <head> before paint (see layout.tsx), so a dark page never flashes white. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}
