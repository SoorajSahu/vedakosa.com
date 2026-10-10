export interface ScriptOption {
  code: string;
  name: string;
  sanscriptScheme: string;
}

export const SUPPORTED_SCRIPTS: ScriptOption[] = [
  { code: 'Deva', name: 'Devanagari (देवनागरी)', sanscriptScheme: 'devanagari' },
  { code: 'IAST', name: 'IAST (Roman)', sanscriptScheme: 'iast' },
  { code: 'Telu', name: 'Telugu (తెలుగు)', sanscriptScheme: 'telugu' },
  { code: 'Taml', name: 'Tamil (தமிழ்)', sanscriptScheme: 'tamil' },
  { code: 'Beng', name: 'Bengali (বাংলা)', sanscriptScheme: 'bengali' },
  { code: 'Gujr', name: 'Gujarati (ગુજરાતી)', sanscriptScheme: 'gujarati' },
  { code: 'Knda', name: 'Kannada (ಕನ್ನಡ)', sanscriptScheme: 'kannada' },
  { code: 'Mlym', name: 'Malayalam (മലയാളം)', sanscriptScheme: 'malayalam' }
];
