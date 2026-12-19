export const language = navigator.language.toLowerCase().startsWith('it') ? 'it' : 'en';
export const tr = (english: string, italian: string) => language === 'it' ? italian : english;
