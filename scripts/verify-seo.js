import fs from 'fs';

console.log('--- TEST 1: SITEMAP VERIFICATION ---');
const sitemapIndex = fs.readFileSync('dist/sitemap-index.xml', 'utf8');
console.log('dist/sitemap-index.xml exists:', sitemapIndex.includes('sitemap-0.xml'));
const sitemap0 = fs.readFileSync('dist/sitemap-0.xml', 'utf8');
const hasEnSitemap = sitemap0.includes('/en/');
const hasHiSitemap = sitemap0.includes('/hi/');
console.log('sitemap contains /en/ routes:', hasEnSitemap);
console.log('sitemap contains /hi/ routes:', hasHiSitemap);
if (!hasEnSitemap || !hasHiSitemap) {
  console.error('FAIL: sitemap does not contain both /en/ and /hi/ routes');
  process.exit(1);
}

console.log('\n--- TEST 2: ENGLISH BG 2.13 VERIFICATION ---');
const enHtml = fs.readFileSync('dist/en/library/bg/2/13/index.html', 'utf8');
const enTitle = enHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('EN Title:', enTitle);
const expectedEnTitle = 'Bhagavad Gita 2.13 – Sanskrit Shloka, Synonyms & Purport | VedaKosa';
if (enTitle !== expectedEnTitle) {
  console.error(`FAIL: Title mismatch.\nExpected: "${expectedEnTitle}"\nGot:      "${enTitle}"`);
  process.exit(1);
}

const hiAltMatch = /<link rel="alternate"[^>]*hreflang="hi"[^>]*href="https:\/\/vedakosa\.com\/hi\/library\/bg\/2\/13"[^>]*>/i.test(enHtml);
console.log('EN has alternate link to Hindi:', hiAltMatch);
if (!hiAltMatch) {
  console.error('FAIL: Missing alternate link to https://vedakosa.com/hi/library/bg/2/13');
  process.exit(1);
}

const enSchemaMatch = enHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
if (!enSchemaMatch) {
  console.error('FAIL: No JSON-LD schema found');
  process.exit(1);
}
const enSchema = JSON.parse(enSchemaMatch);
console.log('EN Schema @type:', enSchema['@type']);
console.log('EN Schema text present:', !!enSchema.text && enSchema.text.length > 0);
console.log('EN Schema text preview:', enSchema.text?.slice(0, 40));
console.log('EN BreadcrumbList present:', enSchema.breadcrumb?.['@type'] === 'BreadcrumbList');
console.log('EN Breadcrumb items count:', enSchema.breadcrumb?.itemListElement?.length);
console.log('EN Breadcrumb items:', enSchema.breadcrumb?.itemListElement?.map(x => x.name));

if (!enSchema.text || enSchema.breadcrumb?.['@type'] !== 'BreadcrumbList') {
  console.error('FAIL: Schema missing text body or BreadcrumbList');
  process.exit(1);
}

console.log('\n--- TEST 3: HINDI BG 2.13 VERIFICATION ---');
const hiHtml = fs.readFileSync('dist/hi/library/bg/2/13/index.html', 'utf8');
const hiTitle = hiHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('HI Title:', hiTitle);
const expectedHiTitle = 'श्रीमद्भगवद्गीता २.१३ – संस्कृत श्लोक, शब्दार्थ और तात्पर्य | VedaKosa';
if (hiTitle !== expectedHiTitle) {
  console.error(`FAIL: Hindi Title mismatch.\nExpected: "${expectedHiTitle}"\nGot:      "${hiTitle}"`);
  process.exit(1);
}

const hiDesc = hiHtml.match(/<meta name="description" content="([^"]*)"/)?.[1];
console.log('HI Description:', hiDesc);
const expectedHiDesc = 'वेदाकोश पर श्रीमद्भगवद्गीता अध्याय २, श्लोक १३ का मूल संस्कृत श्लोक, शब्दार्थ, सरल हिंदी अनुवाद और श्रील प्रभुपाद का प्रामाणिक तात्पर्य पढ़ें।';
if (hiDesc !== expectedHiDesc) {
  console.error(`FAIL: Hindi Description mismatch.\nExpected: "${expectedHiDesc}"\nGot:      "${hiDesc}"`);
  process.exit(1);
}

console.log('\n--- TEST 4: ROBOTS.TXT VERIFICATION ---');
const robots = fs.readFileSync('public/robots.txt', 'utf8');
console.log('robots.txt content:\n' + robots);
if (!robots.includes('Sitemap: https://vedakosa.com/sitemap-index.xml')) {
  console.error('FAIL: robots.txt missing sitemap reference');
  process.exit(1);
}

console.log('\n--- TEST 5: HOME PAGE VERIFICATION ---');
const homeHtml = fs.readFileSync('dist/index.html', 'utf8');
const homeTitle = homeHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('Home Title:', homeTitle);
const expectedHomeTitle = 'VedaKosa – Read Bhagavad Gita, Bhagavatam & Vedic Scriptures Online';
if (homeTitle !== expectedHomeTitle) {
  console.error(`FAIL: Home Title mismatch.\nExpected: "${expectedHomeTitle}"\nGot:      "${homeTitle}"`);
  process.exit(1);
}
const homeSchemaMatch = homeHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
if (homeSchemaMatch) {
  const homeSchema = JSON.parse(homeSchemaMatch);
  console.log('Home Schema @type:', homeSchema['@type']);
  console.log('Home SearchAction target:', homeSchema.potentialAction?.target);
}

console.log('\n--- TEST 6: CHAPTER OVERVIEW VERIFICATION ---');
const chHtml = fs.readFileSync('dist/library/bg/2/index.html', 'utf8');
const chTitle = chHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('Chapter Title:', chTitle);
if (!chTitle || !chTitle.startsWith('Bhagavad Gita Chapter 2:') || !chTitle.endsWith('All Verses Online | VedaKosa')) {
  console.error('FAIL: Chapter overview title does not match formula');
  process.exit(1);
}

console.log('\n--- TEST 7: ERROR PAGES (404 & 500) VERIFICATION ---');
const notFoundHtml = fs.readFileSync('dist/404.html', 'utf8');
const notFoundTitle = notFoundHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('404 Title:', notFoundTitle);
const notFoundNoindex = notFoundHtml.includes('<meta name="robots" content="noindex, nofollow"');
console.log('404 has noindex:', notFoundNoindex);
if (!notFoundTitle?.includes('404') || !notFoundNoindex) {
  console.error('FAIL: 404 page title missing or noindex meta tag missing');
  process.exit(1);
}

const serverErrorHtml = fs.readFileSync('dist/500.html', 'utf8');
const serverErrorTitle = serverErrorHtml.match(/<title>([^<]*)<\/title>/)?.[1];
console.log('500 Title:', serverErrorTitle);
const serverErrorNoindex = serverErrorHtml.includes('<meta name="robots" content="noindex, nofollow"');
console.log('500 has noindex:', serverErrorNoindex);
if (!serverErrorTitle?.includes('500') || !serverErrorNoindex) {
  console.error('FAIL: 500 page title missing or noindex meta tag missing');
  process.exit(1);
}

const inSitemap404 = sitemap0.includes('/404');
const inSitemap500 = sitemap0.includes('/500');
console.log('Sitemap excludes 404:', !inSitemap404);
console.log('Sitemap excludes 500:', !inSitemap500);
if (inSitemap404 || inSitemap500) {
  console.error('FAIL: Error pages must be excluded from sitemap');
  process.exit(1);
}

console.log('\n--- TEST 8: MPA ROUTES & CLOUDFLARE CONFIG VERIFICATION ---');
const aboutHtml = fs.readFileSync('dist/about/index.html', 'utf8');
const contactHtml = fs.readFileSync('dist/contact/index.html', 'utf8');
const privacyHtml = fs.readFileSync('dist/privacy/index.html', 'utf8');
const termsHtml = fs.readFileSync('dist/terms/index.html', 'utf8');

console.log('About page generated:', aboutHtml.includes('About Us'));
console.log('Contact page generated:', contactHtml.includes('Contact'));
console.log('Privacy page generated:', privacyHtml.includes('Privacy Policy'));
console.log('Terms page generated:', termsHtml.includes('Terms &amp; Conditions') || termsHtml.includes('Terms & Conditions'));

if (!aboutHtml.includes('About Us') || !contactHtml.includes('Contact') || !privacyHtml.includes('Privacy Policy') || !termsHtml.includes('Terms')) {
  console.error('FAIL: Missing content in new MPA pages');
  process.exit(1);
}

// Check Header & Footer links
const headerHtml = fs.readFileSync('dist/index.html', 'utf8');
console.log('Header/Footer links to /about:', headerHtml.includes('href="/about"'));
console.log('Header/Footer links to /contact:', headerHtml.includes('href="/contact"'));
console.log('Header/Footer links to /privacy:', headerHtml.includes('href="/privacy"'));
console.log('Header/Footer links to /terms:', headerHtml.includes('href="/terms"'));
console.log('Mobile hamburger menu present:', headerHtml.includes('open-mobile-sidebar'));

// Check Cloudflare files
const hasWrangler = fs.existsSync('wrangler.jsonc');
const hasHeaders = fs.existsSync('public/_headers');
console.log('wrangler.jsonc exists:', hasWrangler);
console.log('public/_headers exists:', hasHeaders);

if (!hasWrangler || !hasHeaders) {
  console.error('FAIL: Missing Cloudflare configuration files');
  process.exit(1);
}

console.log('\nALL VERIFICATION TESTS PASSED SUCCESSFULLY!');


