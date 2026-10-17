<script lang="ts">
  import { onMount } from 'svelte';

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

  export interface SearchItem {
    id: string;
    slug: string;
    chapter: string;
    unit: string;
    displayUnit?: string;
    aliases?: string[];
    ref: string;
    shortRef: string;
    chapterTitle: string;
    deva: string;
    iast: string;
    translation: string;
    translationHi?: string;
    purportSnippet?: string;
  }

  export interface MatchResult {
    item: SearchItem;
    href: string;
    matchedIn: 'ref' | 'translation' | 'sanskrit' | 'iast' | 'purport';
    snippet: string;
  }

  let isOpen = false;
  let query = '';
  let index: SearchItem[] = [];
  let results: MatchResult[] = [];
  let isLoadingIndex = false;
  let hasSearched = false;

  async function loadIndex() {
    if (index.length > 0 || isLoadingIndex) return;
    isLoadingIndex = true;
    try {
      const res = await fetch('/search-index.json');
      if (res.ok) {
        index = await res.json();
      }
    } catch (e) {
      console.warn('Could not load search index:', e);
    } finally {
      isLoadingIndex = false;
    }
  }

  export function open() {
    isOpen = true;
    loadIndex();
    setTimeout(() => {
      document.getElementById('search-modal-input')?.focus();
    }, 60);
  }

  export function close() {
    isOpen = false;
    query = '';
    results = [];
    hasSearched = false;
  }

  function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightMatches(text: string, term: string): string {
    if (!term || !text) return text;
    try {
      const regex = new RegExp(`(${escapeRegex(term)})`, 'gi');
      return text.replace(regex, '<mark class="bg-amber-200 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 px-0.5 rounded font-medium">$1</mark>');
    } catch {
      return text;
    }
  }

  function performSearch() {
    const q = query.trim().toLowerCase();
    if (!q) {
      results = [];
      hasSearched = false;
      return;
    }

    hasSearched = true;
    if (index.length === 0) return;

    // Check if query is looking for chapter.verse directly e.g. "2.13" or "2 13" or "bg 2.13"
    const numMatch = q.match(/(?:bg\s*)?(\d{1,2})[.:\s]+(\d{1,3})/i);
    let targetChapter: string | null = null;
    let targetUnit: string | null = null;
    if (numMatch) {
      targetChapter = numMatch[1];
      targetUnit = numMatch[2];
    }

    const matches: MatchResult[] = [];

    for (const item of index) {
      const href = `/library/${item.slug}/${item.chapter}/${item.unit}`;

      // 1. Exact or partial chapter/unit match (supports composite verse aliases like 1.17 -> 1.16-18)
      const isUnitMatch = item.chapter === targetChapter &&
        (item.unit === targetUnit || (item.aliases && item.aliases.includes(targetUnit)));

      if (targetChapter && targetUnit && isUnitMatch) {
        matches.unshift({
          item,
          href,
          matchedIn: 'ref',
          snippet: item.translation.substring(0, 180) + '...'
        });
        continue;
      }

      // Check if reference contains query e.g. "bg 2" or "chapter 2"
      if (item.ref.toLowerCase().includes(q) || item.shortRef.toLowerCase().includes(q)) {
        matches.push({
          item,
          href,
          matchedIn: 'ref',
          snippet: highlightMatches(item.translation.substring(0, 180) + '...', q)
        });
        continue;
      }

      // 2. Translation match
      const transIdx = item.translation.toLowerCase().indexOf(q);
      if (transIdx !== -1) {
        const start = Math.max(0, transIdx - 40);
        const end = Math.min(item.translation.length, transIdx + q.length + 80);
        const snip = (start > 0 ? '...' : '') + item.translation.substring(start, end) + (end < item.translation.length ? '...' : '');
        matches.push({
          item,
          href,
          matchedIn: 'translation',
          snippet: highlightMatches(snip, q)
        });
        continue;
      }

      // 3. IAST Transliteration match
      const iastIdx = item.iast.toLowerCase().indexOf(q);
      if (iastIdx !== -1) {
        const start = Math.max(0, iastIdx - 30);
        const end = Math.min(item.iast.length, iastIdx + q.length + 60);
        const snip = (start > 0 ? '...' : '') + item.iast.substring(start, end) + (end < item.iast.length ? '...' : '');
        matches.push({
          item,
          href,
          matchedIn: 'iast',
          snippet: highlightMatches(snip, q)
        });
        continue;
      }

      // 4. Sanskrit Devanagari match
      if (item.deva && item.deva.includes(q)) {
        matches.push({
          item,
          href,
          matchedIn: 'sanskrit',
          snippet: highlightMatches(item.deva.substring(0, 120), q)
        });
        continue;
      }

      // 5. Hindi Translation match
      if (item.translationHi && item.translationHi.includes(q)) {
        const hiIdx = item.translationHi.indexOf(q);
        const start = Math.max(0, hiIdx - 40);
        const end = Math.min(item.translationHi.length, hiIdx + q.length + 80);
        const snip = (start > 0 ? '...' : '') + item.translationHi.substring(start, end) + '...';
        matches.push({
          item,
          href,
          matchedIn: 'translation',
          snippet: highlightMatches(snip, q)
        });
        continue;
      }

      // 6. Purport match
      if (item.purportSnippet && item.purportSnippet.toLowerCase().includes(q)) {
        const pIdx = item.purportSnippet.toLowerCase().indexOf(q);
        const start = Math.max(0, pIdx - 30);
        const end = Math.min(item.purportSnippet.length, pIdx + q.length + 80);
        const snip = 'Purport: ...' + item.purportSnippet.substring(start, end) + '...';
        matches.push({
          item,
          href,
          matchedIn: 'purport',
          snippet: highlightMatches(snip, q)
        });
      }

      if (matches.length >= 25) break;
    }

    results = matches;
  }

  function handleKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      if (isOpen) close();
      else open();
    } else if (e.key === 'Escape' && isOpen) {
      close();
    }
  }

  onMount(() => {
    // Pre-fetch search index quietly in idle
    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(() => { loadIndex(); });
    } else {
      setTimeout(loadIndex, 1000);
    }

    window.addEventListener('keydown', handleKeydown);
    const handleOpenReq = (e?: any) => {
      open();
      if (e?.detail?.query) {
        query = e.detail.query;
        performSearch();
      }
    };
    window.addEventListener('open-search-modal', handleOpenReq);

    return () => {
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('open-search-modal', handleOpenReq);
    };
  });
</script>

<!-- Search trigger button for Header -->
<button
  type="button"
  on:click={open}
  class="flex items-center gap-2 px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-amber-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition font-sans cursor-pointer"
  title="Search verses (Ctrl+K)"
  aria-label="Search scriptures"
>
  <svg class="w-4 h-4 text-stone-500 dark:text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
  <span class="hidden sm:inline">Search</span>
  <kbd class="hidden sm:inline-block text-[10px] bg-stone-100 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded px-1.5 py-0.5 text-stone-500 dark:text-stone-400 font-mono">⌘K</kbd>
</button>

<!-- Modal overlay -->
{#if isOpen}
  <div
    use:portal
    class="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-stone-950/60 backdrop-blur-xs animate-in fade-in duration-150"
    role="dialog"
    aria-modal="true"
    aria-label="Scripture Search"
    tabindex="-1"
    on:click={(e) => { if (e.target === e.currentTarget) close(); }}
  >
    <div
      class="bg-white dark:bg-[#181614] rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
    >
      <!-- Search Input Bar -->
      <div class="flex items-center border-b border-stone-100 dark:border-stone-800 px-4 py-3.5 gap-3 bg-stone-50/50 dark:bg-stone-900/40">
        <svg class="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          id="search-modal-input"
          type="text"
          bind:value={query}
          on:input={performSearch}
          placeholder="Search verses, keywords (e.g. 2.13, soul, dehino, yoga)..."
          class="w-full text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 bg-transparent text-sm focus:outline-none font-sans"
        />
        {#if query}
          <button
            type="button"
            on:click={() => { query = ''; results = []; hasSearched = false; }}
            class="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs p-1"
            aria-label="Clear search"
          >
            ✕
          </button>
        {/if}
      </div>

      <!-- Search Results Area -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 font-sans">
        {#if results.length > 0}
          <div class="text-[11px] uppercase tracking-wider text-stone-400 dark:text-stone-500 font-semibold mb-2">
            Found {results.length} matches across Bhagavad-gītā
          </div>
          {#each results as res}
            <a
              href={res.href}
              on:click={close}
              class="block p-3.5 rounded-xl border border-stone-100 dark:border-stone-800/80 hover:border-amber-400 dark:hover:border-amber-600/60 bg-stone-50/40 dark:bg-stone-900/30 hover:bg-amber-50/30 dark:hover:bg-amber-950/20 transition group"
            >
              <div class="flex items-center justify-between gap-2 mb-1">
                <span class="font-serif font-bold text-sm text-stone-900 dark:text-amber-100 group-hover:text-amber-800 dark:group-hover:text-amber-300">
                  {res.item.ref}
                </span>
                <span class="text-[10px] text-stone-400 dark:text-stone-500 font-sans">
                  Chapter {res.item.chapter}
                </span>
              </div>
              {#if res.item.chapterTitle}
                <div class="text-[11px] text-stone-500 dark:text-stone-400 font-sans line-clamp-1 mb-1.5">
                  {res.item.chapterTitle}
                </div>
              {/if}
              <div class="text-xs text-stone-700 dark:text-stone-300 font-serif leading-relaxed line-clamp-2">
                {@html res.snippet}
              </div>
            </a>
          {/each}
        {:else if hasSearched && query.trim()}
          <div class="py-12 text-center text-stone-500 dark:text-stone-400 text-xs space-y-2">
            <p class="font-serif text-sm text-stone-800 dark:text-stone-200">No matches found for "{query}"</p>
            <p class="text-stone-400 dark:text-stone-500">Try searching by verse number (e.g. 2.13), a word in Sanskrit, or an English concept like "soul" or "duty".</p>
            <div class="pt-3">
              <a href="/library/bg/1/1" on:click={close} class="text-amber-700 dark:text-amber-400 hover:underline font-medium">
                Open Chapter 1 &rarr;
              </a>
            </div>
          </div>
        {:else}
          <div class="py-10 text-center text-stone-400 dark:text-stone-500 text-xs space-y-2">
            <div class="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <p class="font-medium text-stone-700 dark:text-stone-300">Instant Full-Text Scripture Search</p>
            <p class="max-w-xs mx-auto text-stone-500 dark:text-stone-400">
              Type a verse reference (e.g. <span class="font-mono text-amber-700 dark:text-amber-400">2.13</span>) or any word in English, IAST Roman, or Devanagari.
            </p>
          </div>
        {/if}
      </div>

      <!-- Modal Footer -->
      <div class="border-t border-stone-100 dark:border-stone-800 px-4 py-2.5 bg-stone-50/50 dark:bg-stone-900/40 text-[11px] text-stone-400 dark:text-stone-500 flex justify-between items-center font-sans">
        <span>Press <kbd class="px-1.5 py-0.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded text-stone-600 dark:text-stone-300 font-mono">ESC</kbd> to exit</span>
        <span>All 18 Chapters Indexed</span>
      </div>
    </div>
  </div>
{/if}
