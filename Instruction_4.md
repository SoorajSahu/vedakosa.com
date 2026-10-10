================================================================================
ENGINEERING TASK: COMPLETE SEO & DISCOVERABILITY ENGINE FOR VEDAKOSA.COM
Architecture: Astro (Static SSR/SSG) + Svelte Islands + SQLite / OPFS + @astrojs/sitemap
Target Domain: https://vedakosa.com
File Target: SEO_SPEC.txt
================================================================================

### 1. OBJECTIVE & SCOPE
Implement an end-to-end programmatic SEO architecture for vedakosa.com across
all Vedic books, chapters, and verse reader pages (Bhagavad Gita, Srimad Bhagavatam,
Ramayana, etc.).

The system must automatically capture:
1. High-Volume Generic Keywords ("read bhagavad gita online", "srimad bhagavatam canto wise",
   "sanskrit shlokas with hindi meaning")
2. Programmatic Long-Tail Queries ("bhagavad gita chapter 2 verse 13", "karmanye vadhikaraste
   shloka meaning", "bg 2.13 purports by prabhupada")
3. Multi-Lingual Hindi Intent Queries ("श्रीमद्भगवद्गीता यथारूप हिंदी", "bhagavad gita shlok hindi anuvad tatparya")
4. Rich Schema.org markup (JSON-LD Breadcrumbs, Books, Chapters, WebSite search action)
   for Google Answer Box rankings.

---

### 2. CORE SEO RULES & FORMULAS

#### A. Title Tag Template
- English Verse:
  "{Book Title} {Chapter}.{Verse} – Sanskrit Shloka, Synonyms & Purport | VedaKosa"
  Example: "Bhagavad Gita 2.13 – Sanskrit Shloka, Synonyms & Purport | VedaKosa"
- Hindi Verse:
  "{Hindi Book Title} {Chapter}.{Verse} – संस्कृत श्लोक, शब्दार्थ और तात्पर्य | VedaKosa"
  Example: "श्रीमद्भगवद्गीता २.१३ – संस्कृत श्लोक, शब्दार्थ और तात्पर्य | VedaKosa"
- Chapter Overview:
  "{Book Title} Chapter {Chapter}: {Chapter Title} – All Verses Online | VedaKosa"
- Canonical Home:
  "VedaKosa – Read Bhagavad Gita, Bhagavatam & Vedic Scriptures Online"

#### B. Dynamic Meta Description Formula
- English Verse:
  "Read {Book Title} Chapter {Chapter}, Verse {Verse} on VedaKosa. Original Devanagari Sanskrit text, IAST transliteration, word-for-word synonyms, translation, and complete purport by Srila Prabhupada."
- Hindi Verse:
  "वेदाकोश पर {Hindi Book Title} अध्याय {Chapter}, श्लोक {Verse} का मूल संस्कृत श्लोक, शब्दार्थ, सरल हिंदी अनुवाद और श्रील प्रभुपाद का प्रामाणिक तात्पर्य पढ़ें।"

#### C. Multilingual Canonical & Hreflang Tags
Every page must have bi-directional hreflang alternates:
- <link rel="canonical" href="https://vedakosa.com/[lang]/library/[book]/[chapter]/[unit]" />
- <link rel="alternate" hreflang="en" href="https://vedakosa.com/en/library/[book]/[chapter]/[unit]" />
- <link rel="alternate" hreflang="hi" href="https://vedakosa.com/hi/library/[book]/[chapter]/[unit]" />
- <link rel="alternate" hreflang="x-default" href="https://vedakosa.com/en/library/[book]/[chapter]/[unit]" />

---

### 3. IMPLEMENTATION STEPS

#### Step 3.1: Install Astro Sitemap Integration
Run in shell:
npm install @astrojs/sitemap

Update 'astro.config.mjs' to include the site domain and sitemap integration:

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
// ...existing integrations (svelte, tailwind, AstroPWA)

export default defineConfig({
  site: 'https://vedakosa.com',
  integrations: [
    // existing integrations,
    sitemap({
      filter: (page) => !page.includes('/offline'),
      i18n: {
        defaultLocale: 'en',
        locales: {
          en: 'en',
          hi: 'hi',
        },
      },
    }),
  ],
  // ...rest of config
});

#### Step 3.2: Create SEO Head Component ('src/components/layout/SeoHead.astro')
Create this reusable component that generates comprehensive open graph,
Twitter card, canonical, meta keywords, and JSON-LD schema:

---
interface Props {
  title: string;
  description: string;
  canonicalUrl: string;
  lang?: 'en' | 'hi';
  alternateUrls?: { en: string; hi: string };
  schemaData?: Record<string, any>;
  ogType?: 'website' | 'article' | 'book';
  keywords?: string[];
}

const {
  title,
  description,
  canonicalUrl,
  lang = 'en',
  alternateUrls,
  schemaData,
  ogType = 'website',
  keywords = [
    'vedakosa',
    'bhagavad gita online',
    'srimad bhagavatam',
    'vedic literature online',
    'sanskrit shlokas with meaning',
    'prabhupada books',
    'श्रीमद्भगवद्गीता यथारूप हिंदी'
  ]
} = Astro.props;

const siteUrl = 'https://vedakosa.com';
const ogImage = `${siteUrl}/images/vedakosa-og-banner.png`;
---

<!-- Core Metadata -->
<title>{title}</title>
<meta name="description" content={description} />
<meta name="keywords" content={keywords.join(', ')} />
<link rel="canonical" href={canonicalUrl} />

<!-- Multilingual Alternates -->
{alternateUrls && (
  <>
    <link rel="alternate" hreflang="en" href={alternateUrls.en} />
    <link rel="alternate" hreflang="hi" href={alternateUrls.hi} />
    <link rel="alternate" hreflang="x-default" href={alternateUrls.en} />
  </>
)}

<!-- OpenGraph / Facebook -->
<meta property="og:site_name" content="VedaKosa" />
<meta property="og:type" content={ogType} />
<meta property="og:url" content={canonicalUrl} />
<meta property="og:title" content={title} />
<meta property="og:description" content={description} />
<meta property="og:image" content={ogImage} />
<meta property="og:locale" content={lang === 'hi' ? 'hi_IN' : 'en_US'} />

<!-- Twitter Cards -->
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:url" content={canonicalUrl} />
<meta name="twitter:title" content={title} />
<meta name="twitter:description" content={description} />
<meta name="twitter:image" content={ogImage} />

<!-- Structured JSON-LD Schema -->
{schemaData && (
  <script type="application/ld+json" set:html={JSON.stringify(schemaData)} />
)}

#### Step 3.3: Dynamic Reader Page Schema Integration
In 'src/pages/[lang]/library/[book]/[chapter]/[unit].astro', build dynamic schema
and pass it to SeoHead.astro:

1. Build JSON-LD with:
   - "@type": "Chapter" or "Book"
   - "name": Text label and shloka first line
   - "isPartOf": Parent book object
   - "inLanguage": ["sa", "en", "hi"]
   - "text": Sanskrit verse text
   - BreadcrumbList: Home -> Library -> [Book] -> Chapter [X] -> Verse [Y]
2. Compute dynamic programmatic keywords:
   - Combine book slug, chapter number, verse number, and first hemistich of Sanskrit shloka.
3. Pass correct alternate URLs for /en/ and /hi/ routes.

#### Step 3.4: Configure robots.txt ('public/robots.txt')
Create 'public/robots.txt':

User-agent: *
Allow: /
Disallow: /offline
Disallow: /api/

Sitemap: https://vedakosa.com/sitemap-index.xml

---

### 4. ACCEPTANCE & VERIFICATION TESTS
1. Run static build: 'npm run build'. Verify that 'dist/sitemap-index.xml' contains both /en/ and /hi/ routes.
2. Inspect 'dist/en/library/bg/2/13/index.html':
   - Title matches: "Bhagavad Gita 2.13 – Sanskrit Shloka, Synonyms & Purport | VedaKosa"
   - Valid JSON-LD schema present with text body and BreadcrumbList.
   - Alternate tag links to 'https://vedakosa.com/hi/library/bg/2/13'.
3. Inspect 'dist/hi/library/bg/2/13/index.html':
   - Title and description match Hindi Devanagari rules.
================================================================================