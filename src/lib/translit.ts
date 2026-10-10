export { SUPPORTED_SCRIPTS, type ScriptOption } from './scripts';

let sanscriptInstance: any = null;

export async function transliterate(text: string, fromScheme: string, toScheme: string): Promise<string> {
  if (!text || fromScheme === toScheme) return text;
  try {
    if (!sanscriptInstance) {
      const mod = await import('@indic-transliteration/sanscript');
      sanscriptInstance = mod.default || mod;
    }
    return sanscriptInstance.t(text, fromScheme, toScheme);
  } catch (err) {
    console.error('Transliteration failed:', err);
    return text;
  }
}
