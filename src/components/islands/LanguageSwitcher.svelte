<script lang="ts">
  import { onMount } from 'svelte';

  export let defaultLang: string = 'en';

  let currentLang: string = defaultLang;

  function applyLanguage(lang: string) {
    currentLang = lang;
    if (typeof document === 'undefined') return;

    const isHindi = lang === 'hi';
    const root = document.documentElement;

    if (isHindi) {
      root.setAttribute('data-reader-lang', 'hi');
    } else {
      root.removeAttribute('data-reader-lang');
    }

    // Direct DOM manipulation fallback to ensure immediate update regardless of CSS cache/priorities
    const enContent = document.querySelectorAll('.lang-content-en');
    const hiContent = document.querySelectorAll('.lang-content-hi');
    const enText = document.querySelectorAll('.lang-text-en');
    const hiText = document.querySelectorAll('.lang-text-hi');

    enContent.forEach((el) => {
      (el as HTMLElement).style.setProperty('display', isHindi ? 'none' : 'block', 'important');
    });
    hiContent.forEach((el) => {
      (el as HTMLElement).style.setProperty('display', isHindi ? 'block' : 'none', 'important');
    });
    enText.forEach((el) => {
      (el as HTMLElement).style.setProperty('display', isHindi ? 'none' : 'inline', 'important');
    });
    hiText.forEach((el) => {
      (el as HTMLElement).style.setProperty('display', isHindi ? 'inline' : 'none', 'important');
    });

    try {
      localStorage.setItem('preferred_language', lang);
      window.dispatchEvent(new CustomEvent('reader-language-change', { detail: { lang } }));
    } catch (e) {
      // Ignore localStorage error
    }
  }

  function handleSelect(event: Event) {
    const target = event.currentTarget as HTMLSelectElement;
    if (target) {
      applyLanguage(target.value);
    }
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem('preferred_language');
      if (saved && (saved === 'en' || saved === 'hi')) {
        currentLang = saved;
        applyLanguage(saved);
      } else {
        const rootLang = document.documentElement.getAttribute('data-reader-lang');
        if (rootLang === 'hi') {
          currentLang = 'hi';
          applyLanguage('hi');
        }
      }
    } catch (e) {
      // Ignore
    }
  });
</script>

<div class="inline-flex items-center gap-1.5" title="Switch translation and purport language">
  <label for="lang-select" class="text-xs font-sans text-stone-500 dark:text-stone-400 hidden sm:inline">Lang:</label>
  <select
    id="lang-select"
    bind:value={currentLang}
    onchange={handleSelect}
    class="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 rounded-md px-2 py-1 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xs"
    aria-label="Select Content Language"
  >
    <option value="en" class="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">English</option>
    <option value="hi" class="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">हिन्दी (Hindi)</option>
  </select>
</div>
