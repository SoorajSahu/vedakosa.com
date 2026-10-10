declare module '@indic-transliteration/sanscript' {
  export interface SanscriptStatic {
    t(text: string, from: string, to: string, options?: any): string;
    schemes: Record<string, any>;
    isRomanScheme(name: string): boolean;
    addRomanScheme(name: string, scheme: any): void;
    addBrahmicScheme(name: string, scheme: any): void;
  }
  const Sanscript: SanscriptStatic;
  export default Sanscript;
}
