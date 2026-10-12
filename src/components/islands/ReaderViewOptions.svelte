<script lang="ts">
  import { onMount } from 'svelte';
  import { SUPPORTED_SCRIPTS } from '../../lib/scripts';

  function portal(node: HTMLElement) {
    if (typeof document !== 'undefined') {
      document.body.appendChild(node);
    }
    return {
      destroy() {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      }
    };
  }

  export let currentBook: string = '';
  export let currentChapter: string = '';
  export let currentUnit: string = '';
  export let totalVerses: number = 0;

  let isOpen: boolean = false;
  let fontSize: number = 19; // default 19px (Medium-style)
  let isFullWidth: boolean = true;
  let isFullscreen: boolean = false;

  let currentLang: string = 'en';
  let currentScript: string = 'Deva';

  interface ViewOptions {
    devanagari: boolean;
    iast: boolean;
    synonyms: boolean;
    translation: boolean;
    purport: boolean;
  }

  let viewOptions: ViewOptions = {
    devanagari: true,
    iast: true,
    synonyms: true,
    translation: true,
    purport: true
  };

  function updateFontSize(newSize: number) {
    fontSize = Math.min(28, Math.max(14, newSize));
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--reader-font-size', `${fontSize}px`);
      try {
        localStorage.setItem('reader_font_size', String(fontSize));
        window.dispatchEvent(new CustomEvent('reader-font-size-change', { detail: { fontSize } }));
      } catch (e) {}
    }
  }

  function resetFontSize() {
    updateFontSize(19);
  }

  function applyViewOptions(opts: ViewOptions) {
    viewOptions = { ...opts };
    if (typeof document !== 'undefined') {
      const root = document.documentElement;

      if (!viewOptions.devanagari) root.setAttribute('data-hide-deva', 'true');
      else root.removeAttribute('data-hide-deva');

      if (!viewOptions.iast) root.setAttribute('data-hide-iast', 'true');
      else root.removeAttribute('data-hide-iast');

      if (!viewOptions.synonyms) root.setAttribute('data-hide-synonyms', 'true');
      else root.removeAttribute('data-hide-synonyms');

      if (!viewOptions.translation) root.setAttribute('data-hide-translation', 'true');
      else root.removeAttribute('data-hide-translation');

      if (!viewOptions.purport) root.setAttribute('data-hide-purport', 'true');
      else root.removeAttribute('data-hide-purport');

      try {
        localStorage.setItem('reader_view_options', JSON.stringify(viewOptions));
        window.dispatchEvent(new CustomEvent('reader-view-change', { detail: viewOptions }));
      } catch (e) {}
    }
  }

  function toggleOption(key: keyof ViewOptions) {
    const updated = { ...viewOptions, [key]: !viewOptions[key] };
    applyViewOptions(updated);
  }

  function applyPreset(preset: 'all' | 'with_purport' | 'shloka_only' | 'purport_only') {
    switch (preset) {
      case 'all':
        applyViewOptions({ devanagari: true, iast: true, synonyms: true, translation: true, purport: true });
        break;
      case 'with_purport':
        applyViewOptions({ devanagari: true, iast: true, synonyms: false, translation: true, purport: true });
        break;
      case 'shloka_only':
        applyViewOptions({ devanagari: true, iast: true, synonyms: false, translation: false, purport: false });
        break;
      case 'purport_only':
        applyViewOptions({ devanagari: false, iast: false, synonyms: false, translation: true, purport: true });
        break;
    }
  }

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
    } catch (e) {}
  }

  async function applyScript(targetScriptCode: string) {
    currentScript = targetScriptCode;
    const selected = SUPPORTED_SCRIPTS.find((s) => s.code === targetScriptCode);
    if (!selected) return;

    try {
      localStorage.setItem('preferred_indic_script', targetScriptCode);
      window.dispatchEvent(new CustomEvent('reader-script-change', { detail: { scriptCode: targetScriptCode } }));
    } catch (e) {}

    try {
      const { transliterate } = await import('../../lib/translit');

      // 1. Line-by-line padas if available
      const padaEls = document.querySelectorAll('.pada-text');
      if (padaEls.length > 0) {
        for (const el of Array.from(padaEls)) {
          const orig = el.getAttribute('data-original-deva') || el.textContent || '';
          if (!el.hasAttribute('data-original-deva')) {
            el.setAttribute('data-original-deva', orig);
          }
          const source = el.getAttribute('data-original-deva') || orig;
          if (targetScriptCode === 'Deva') {
            el.textContent = source;
          } else {
            el.textContent = await transliterate(source, 'devanagari', selected.sanscriptScheme);
          }
        }
      } else {
        // 2. Direct verse devanagari container
        const verseEl = document.getElementById('verse-devanagari');
        if (verseEl) {
          const orig = verseEl.getAttribute('data-original-deva') || verseEl.textContent || '';
          if (!verseEl.hasAttribute('data-original-deva')) {
            verseEl.setAttribute('data-original-deva', orig);
          }
          const source = verseEl.getAttribute('data-original-deva') || orig;
          if (targetScriptCode === 'Deva') {
            verseEl.textContent = source;
          } else {
            verseEl.textContent = await transliterate(source, 'devanagari', selected.sanscriptScheme);
          }
        }
      }

      // 3. Any continuous mode devanagari elements
      const continuousDevaEls = document.querySelectorAll('.apparatus-shloka-deva, #chapter-view-all .font-serif.text-xl, #chapter-view-all .font-serif.text-2xl');
      if (continuousDevaEls.length > 0) {
        for (const el of Array.from(continuousDevaEls)) {
          const orig = el.getAttribute('data-original-deva') || el.textContent || '';
          if (!el.hasAttribute('data-original-deva')) {
            el.setAttribute('data-original-deva', orig);
          }
          const source = el.getAttribute('data-original-deva') || orig;
          if (targetScriptCode === 'Deva') {
            el.textContent = source;
          } else {
            el.textContent = await transliterate(source, 'devanagari', selected.sanscriptScheme);
          }
        }
      }
    } catch (err) {}
  }

  function toggleFullWidth() {
    isFullWidth = !isFullWidth;
    if (typeof document !== 'undefined') {
      if (isFullWidth) {
        document.documentElement.removeAttribute('data-reader-width');
        document.documentElement.setAttribute('data-reader-width', 'full');
        try { localStorage.setItem('reader_full_width', 'full'); } catch (e) {}
      } else {
        document.documentElement.removeAttribute('data-reader-width');
        document.documentElement.setAttribute('data-reader-width', 'boxed');
        try { localStorage.setItem('reader_full_width', 'boxed'); } catch (e) {}
      }
      window.dispatchEvent(new CustomEvent('reader-width-change', { detail: { isFullWidth } }));
    }
  }

  function toggleBrowserFullscreen() {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
        if (!isFullWidth) {
          toggleFullWidth();
        }
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch (e) {}
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      isOpen = false;
    }
  }

  onMount(() => {
    // 1. Initialize font size from localStorage
    try {
      const savedSize = localStorage.getItem('reader_font_size');
      if (savedSize) {
        fontSize = parseInt(savedSize, 10) || 19;
      }
      document.documentElement.style.setProperty('--reader-font-size', `${fontSize}px`);
    } catch (e) {}

    // 2. Guarantee purport defaults to VISIBLE and migrate any stale hide-purport flags
    const PURPORT_MIGRATION_KEY = 'reader_purport_v2_migrated';
    try {
      document.documentElement.removeAttribute('data-hide-purport');
      const migrated = localStorage.getItem(PURPORT_MIGRATION_KEY);
      if (!migrated) {
        localStorage.setItem(PURPORT_MIGRATION_KEY, 'true');
        const savedOpts = localStorage.getItem('reader_view_options');
        if (savedOpts) {
          const parsed = JSON.parse(savedOpts);
          parsed.purport = true;
          localStorage.setItem('reader_view_options', JSON.stringify(parsed));
        }
      }
    } catch (e) {}

    // 3. Initialize view options
    try {
      const savedOpts = localStorage.getItem('reader_view_options');
      if (savedOpts) {
        const parsed = JSON.parse(savedOpts);
        viewOptions = {
          devanagari: parsed.devanagari !== false,
          iast: parsed.iast !== false,
          synonyms: parsed.synonyms !== false,
          translation: parsed.translation !== false,
          purport: parsed.purport !== false
        };
      } else {
        viewOptions = {
          devanagari: true,
          iast: true,
          synonyms: true,
          translation: true,
          purport: true
        };
      }
      applyViewOptions(viewOptions);
    } catch (e) {}

    // 4. Initialize Language Preference
    try {
      const savedLang = localStorage.getItem('preferred_language');
      if (savedLang === 'hi' || savedLang === 'en') {
        currentLang = savedLang;
        applyLanguage(savedLang);
      }
    } catch (e) {}

    // 5. Initialize Script Preference
    try {
      const savedScript = localStorage.getItem('preferred_indic_script');
      if (savedScript && savedScript !== 'Deva') {
        currentScript = savedScript;
        applyScript(savedScript);
      }
    } catch (e) {}

    // 6. Initialize full width (Default is full width)
    try {
      const savedWidth = localStorage.getItem('reader_full_width');
      if (savedWidth === 'boxed') {
        isFullWidth = false;
        document.documentElement.removeAttribute('data-reader-width');
        document.documentElement.setAttribute('data-reader-width', 'boxed');
      } else {
        isFullWidth = true;
        document.documentElement.setAttribute('data-reader-width', 'full');
      }
    } catch (e) {}

    // 7. Listen for events from other instances & fullscreen change
    const handleRemoteChange = (e: any) => {
      if (e.detail) {
        viewOptions = { ...e.detail };
      }
    };
    const handleRemoteFontSize = (e: any) => {
      if (e.detail && e.detail.fontSize) {
        fontSize = e.detail.fontSize;
      }
    };
    const handleRemoteWidth = (e: any) => {
      if (e.detail) {
        isFullWidth = !!e.detail.isFullWidth;
      }
    };
    const handleFullscreenChange = () => {
      isFullscreen = !!document.fullscreenElement;
    };

    window.addEventListener('reader-view-change', handleRemoteChange);
    window.addEventListener('reader-font-size-change', handleRemoteFontSize);
    window.addEventListener('reader-width-change', handleRemoteWidth);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      window.removeEventListener('reader-view-change', handleRemoteChange);
      window.removeEventListener('reader-font-size-change', handleRemoteFontSize);
      window.removeEventListener('reader-width-change', handleRemoteWidth);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeydown);
    };
  });

  $: sizePercent = Math.round(((fontSize - 19) / 19) * 100);
</script>

<div class="relative inline-block font-sans text-xs">
  <!-- Trigger Button: Single Setting Icon -->
  <button
    on:click={() => (isOpen = !isOpen)}
    type="button"
    class="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-amber-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition font-medium cursor-pointer relative"
    title="Reading & Appearance Settings (Font size, Language, Script, Display)"
    aria-label="Reading Appearance Settings"
    aria-expanded={isOpen}
    aria-haspopup="dialog"
  >
    <span class="font-serif font-bold text-xs text-stone-700 dark:text-stone-300">Aa</span>
    {#if fontSize !== 19 || currentLang === 'hi' || currentScript !== 'Deva' || !viewOptions.purport || !viewOptions.synonyms || !viewOptions.devanagari || !viewOptions.translation}
      <span class="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500" title="Custom settings active"></span>
    {/if}
  </button>

  {#if isOpen}
    <div
      use:portal
      class="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 dark:bg-black/80 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Reading & Layout Settings"
      tabindex="-1"
      on:click={(e) => { if (e.target === e.currentTarget) isOpen = false; }}
    >
      <!-- Modal Content: Centered horizontally and vertically on phone and desktop -->
      <div
        class="bg-white dark:bg-[#181512] rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 w-full max-w-sm sm:max-w-md p-4 sm:p-5 space-y-4 animate-in zoom-in-95 duration-150 text-stone-800 dark:text-stone-200 max-h-[88vh] overflow-y-auto my-auto"
      >
        <!-- Dialog Header -->
        <div class="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-2.5">
          <div class="flex items-center gap-1.5">
            <svg class="w-4 h-4 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h3 class="font-bold text-sm text-stone-900 dark:text-stone-100">Reading &amp; Layout Settings</h3>
          </div>
          <button
            type="button"
            on:click={() => (isOpen = false)}
            class="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

      <!-- SECTION 1: Language & Indic Script Selection -->
      <div class="space-y-2 pb-3 border-b border-stone-100 dark:border-stone-800">
        <div class="flex items-center justify-between">
          <span class="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-400">
            Language &amp; Script
          </span>
          <span class="text-[10px] text-stone-400">Content Display</span>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <!-- Language Toggle -->
          <div class="space-y-1">
            <span class="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">Language</span>
            <div class="flex rounded-lg border border-stone-200 dark:border-stone-700 p-0.5 bg-stone-100/70 dark:bg-stone-900/60">
              <button
                type="button"
                on:click={() => applyLanguage('en')}
                class={`flex-1 py-1 px-1.5 rounded-md text-xs font-medium transition cursor-pointer text-center ${
                  currentLang === 'en'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                English
              </button>
              <button
                type="button"
                on:click={() => applyLanguage('hi')}
                class={`flex-1 py-1 px-1.5 rounded-md text-xs font-medium transition cursor-pointer text-center ${
                  currentLang === 'hi'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          <!-- Script Dropdown -->
          <div class="space-y-1">
            <label for="settings-script-select" class="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
              Indic Script
            </label>
            <select
              id="settings-script-select"
              bind:value={currentScript}
              on:change={() => applyScript(currentScript)}
              class="w-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 rounded-lg py-1 px-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-2xs truncate"
            >
              {#each SUPPORTED_SCRIPTS as s}
                <option value={s.code} class="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">{s.name}</option>
              {/each}
            </select>
          </div>
        </div>
      </div>

      <!-- SECTION 2: Screen & Layout Mode -->
      <div class="space-y-2 pb-3 border-b border-stone-100 dark:border-stone-800">
        <div class="flex items-center justify-between">
          <span class="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-400">
            Screen &amp; Layout Mode
          </span>
          <span class="text-[10px] text-stone-400">Max Width</span>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <!-- Full Width Toggle -->
          <button
            type="button"
            on:click={toggleFullWidth}
            class="p-2 rounded-lg border text-left transition flex items-center gap-2 cursor-pointer {isFullWidth ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 font-semibold' : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/40 text-stone-700 dark:text-stone-300'}"
          >
            <svg class="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h8m-8 5h8m-8 5h8M4 6h16M4 18h16" />
            </svg>
            <div class="leading-tight">
              <div class="text-xs">{isFullWidth ? 'Full Width: ON' : 'Boxed Width: ON'}</div>
              <div class="text-[10px] text-stone-400 font-normal">{isFullWidth ? 'Unboxed full width' : 'Narrow boxed card'}</div>
            </div>
          </button>

          <!-- Browser Fullscreen -->
          <button
            type="button"
            on:click={toggleBrowserFullscreen}
            class="p-2 rounded-lg border text-left transition flex items-center gap-2 cursor-pointer border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/40 text-stone-700 dark:text-stone-300 hover:border-amber-400"
          >
            <svg class="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
            <div class="leading-tight">
              <div class="text-xs">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (F11)'}</div>
              <div class="text-[10px] text-stone-400 font-normal">Distraction-free</div>
            </div>
          </button>
        </div>
      </div>

      <!-- SECTION 3: Font Size Slider -->
      <div class="space-y-2 pb-3 border-b border-stone-100 dark:border-stone-800">
        <div class="flex items-center justify-between">
          <label for="font-size-range" class="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-400">
            Font Size (Purport &amp; Verses)
          </label>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {fontSize}px
              {#if sizePercent === 0}
                <span class="text-[10px] text-stone-400 font-normal">(Default)</span>
              {:else if sizePercent > 0}
                <span class="text-[10px] text-amber-600 dark:text-amber-400 font-normal">(+{sizePercent}%)</span>
              {:else}
                <span class="text-[10px] text-amber-600 dark:text-amber-400 font-normal">({sizePercent}%)</span>
              {/if}
            </span>
            {#if fontSize !== 19}
              <button
                type="button"
                on:click={resetFontSize}
                class="text-[10px] text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Reset
              </button>
            {/if}
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <button
            type="button"
            on:click={() => updateFontSize(fontSize - 1)}
            disabled={fontSize <= 14}
            class="w-7 h-7 rounded border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-30 transition flex items-center justify-center cursor-pointer"
            title="Decrease font size"
          >
            A-
          </button>

          <input
            id="font-size-range"
            type="range"
            min="14"
            max="28"
            step="1"
            bind:value={fontSize}
            on:input={() => updateFontSize(fontSize)}
            class="flex-1 accent-amber-600 dark:accent-amber-500 cursor-pointer h-2 bg-stone-200 dark:bg-stone-700 rounded-lg appearance-none"
          />

          <button
            type="button"
            on:click={() => updateFontSize(fontSize + 1)}
            disabled={fontSize >= 28}
            class="w-7 h-7 rounded border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-30 transition flex items-center justify-center cursor-pointer"
            title="Increase font size"
          >
            A+
          </button>
        </div>
      </div>

      <!-- SECTION 4: Apparatus Visibility Toggles -->
      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-400">
            Show / Hide Sections
          </span>
          <span class="text-[10px] text-stone-400">Apparatus Display</span>
        </div>

        <!-- Quick Presets -->
        <div class="flex flex-wrap gap-1">
          <button
            type="button"
            on:click={() => applyPreset('all')}
            class="px-2 py-0.5 rounded text-[10px] font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer"
          >
            All (Complete)
          </button>
          <button
            type="button"
            on:click={() => applyPreset('with_purport')}
            class="px-2 py-0.5 rounded text-[10px] font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer"
          >
            Verse + Purport
          </button>
          <button
            type="button"
            on:click={() => applyPreset('shloka_only')}
            class="px-2 py-0.5 rounded text-[10px] font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer"
          >
            Shloka Only
          </button>
          <button
            type="button"
            on:click={() => applyPreset('purport_only')}
            class="px-2 py-0.5 rounded text-[10px] font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer"
          >
            Purport Only
          </button>
        </div>

        <!-- Checkboxes with Direct Click Actions -->
        <div class="space-y-1.5 pt-1">
          <label class="flex items-center justify-between p-1.5 rounded hover:bg-stone-50 dark:hover:bg-stone-900/40 cursor-pointer transition select-none">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full {viewOptions.devanagari ? 'bg-amber-600 dark:bg-amber-400' : 'bg-stone-300 dark:bg-stone-600'}"></span>
              <span class="font-medium">Devanagari (Verse)</span>
            </span>
            <input
              type="checkbox"
              bind:checked={viewOptions.devanagari}
              on:change={() => applyViewOptions(viewOptions)}
              class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
          </label>

          <label class="flex items-center justify-between p-1.5 rounded hover:bg-stone-50 dark:hover:bg-stone-900/40 cursor-pointer transition select-none">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full {viewOptions.iast ? 'bg-amber-600 dark:bg-amber-400' : 'bg-stone-300 dark:bg-stone-600'}"></span>
              <span class="font-medium">Roman Transliteration (IAST)</span>
            </span>
            <input
              type="checkbox"
              bind:checked={viewOptions.iast}
              on:change={() => applyViewOptions(viewOptions)}
              class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
          </label>

          <label class="flex items-center justify-between p-1.5 rounded hover:bg-stone-50 dark:hover:bg-stone-900/40 cursor-pointer transition select-none">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full {viewOptions.synonyms ? 'bg-amber-600 dark:bg-amber-400' : 'bg-stone-300 dark:bg-stone-600'}"></span>
              <span class="font-medium">Word-for-Word Synonyms</span>
            </span>
            <input
              type="checkbox"
              bind:checked={viewOptions.synonyms}
              on:change={() => applyViewOptions(viewOptions)}
              class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
          </label>

          <label class="flex items-center justify-between p-1.5 rounded hover:bg-stone-50 dark:hover:bg-stone-900/40 cursor-pointer transition select-none">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full {viewOptions.translation ? 'bg-amber-600 dark:bg-amber-400' : 'bg-stone-300 dark:bg-stone-600'}"></span>
              <span class="font-medium">Translation</span>
            </span>
            <input
              type="checkbox"
              bind:checked={viewOptions.translation}
              on:change={() => applyViewOptions(viewOptions)}
              class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
          </label>

          <label class="flex items-center justify-between p-1.5 rounded hover:bg-stone-50 dark:hover:bg-stone-900/40 cursor-pointer transition select-none">
            <span class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full {viewOptions.purport ? 'bg-amber-600 dark:bg-amber-400' : 'bg-stone-300 dark:bg-stone-600'}"></span>
              <span class="font-medium">Purport Commentary</span>
            </span>
            <input
              type="checkbox"
              bind:checked={viewOptions.purport}
              on:change={() => applyViewOptions(viewOptions)}
              class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
          </label>
        </div>
      </div>

      <!-- SECTION 5: Chapter Mode Option (View all sloks of chapter) -->
      {#if currentBook && currentChapter}
        <div class="pt-3 border-t border-stone-100 dark:border-stone-800">
          <a
            href={`/library/${currentBook}/${currentChapter}?view=all`}
            class="w-full py-2 px-3 rounded-lg bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 font-medium flex items-center justify-between transition cursor-pointer"
          >
            <span class="flex items-center gap-1.5">
              <span>📜</span>
              <span>All Verses of Chapter {currentChapter}</span>
            </span>
            <span>&rarr;</span>
          </a>
        </div>
      {/if}
      </div>
    </div>
  {/if}
</div>
