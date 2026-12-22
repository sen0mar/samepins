/** Where the visitor's choice is kept: `"light"`, `"dark"`, or nothing to follow the system. */
export const THEME_STORAGE_KEY = 'theme';

/**
 * Runs inline before the first paint (docs/frontend/overview.md "Dark mode"): adds `.dark` to
 * `<html>` from localStorage, else from the system setting, so cached pages never flash.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;
