<script lang="ts">
  import { onMount } from 'svelte';
  import {
    getBookmarks,
    removeBookmark,
    toggleBookmark,
    isBookmarked,
    getStarred,
    removeStarred,
    getLastRead,
    addDefaultInitialBookmark,
    clearBookmarks,
    type BookmarkItem,
    type StarredHighlightItem
  } from '../../lib/bookmarks';

  let isOpen = false;
  let activeTab: 'bookmarks' | 'starred' = 'bookmarks';
  let bookmarks: BookmarkItem[] = [];
  let starred: StarredHighlightItem[] = [];
  let currentReadingPath = '';
  let isCurrentPageBookmarked = false;
  let currentPageRef = '';
  let currentPageTitle = '';
  let lastRead: { path: string; ref: string; title: string; timestamp: number } | null = null;

  // Svelte portal action: mounts modal directly into document.body so it is ALWAYS centered in the viewport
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

  function loadData() {
    bookmarks = getBookmarks();
    starred = getStarred();
    lastRead = getLastRead();
    checkCurrentPage();
  }

  function checkCurrentPage() {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname;
    currentReadingPath = path;
    isCurrentPageBookmarked = isBookmarked(path);

    const parts = path.split('/').filter(Boolean);
    const libIdx = parts.indexOf('library');

    if (libIdx !== -1 && parts.length > libIdx + 1) {
      const ch = parts[libIdx + 2];
      const unit = parts[libIdx + 3];
      if (ch && unit) {
        currentPageRef = `Bhagavad-gītā ${ch}.${unit}`;
      } else if (ch) {
        currentPageRef = `Bhagavad-gītā Chapter ${ch}`;
      } else {
        currentPageRef = 'Bhagavad-gītā As It Is';
      }

      const h1 = document.querySelector('h1');
      if (h1 && h1.textContent) {
        currentPageTitle = h1.textContent.trim();
      }
    } else {
      currentPageRef = '';
      currentPageTitle = '';
    }
  }

  export function open(tab: 'bookmarks' | 'starred' = 'bookmarks') {
    activeTab = tab;
    loadData();
    isOpen = true;
  }

  export function close() {
    isOpen = false;
  }

  function handleBookmarkCurrentPage() {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname;
    const parts = path.split('/').filter(Boolean);
    const libIdx = parts.indexOf('library');
    const bookSlug = (libIdx !== -1 && parts[libIdx + 1]) ? parts[libIdx + 1] : 'bg';
    const chapterNum = (libIdx !== -1 && parts[libIdx + 2]) ? parts[libIdx + 2] : '1';
    const unit = (libIdx !== -1 && parts[libIdx + 3]) ? parts[libIdx + 3] : '1';

    const item: BookmarkItem = {
      id: `${bookSlug}-${chapterNum}-${unit}`,
      bookSlug,
      chapterNum,
      unit,
      ref: currentPageRef || `Bhagavad-gītā ${chapterNum}.${unit}`,
      title: currentPageTitle || `Verse ${chapterNum}.${unit}`,
      path,
      timestamp: Date.now()
    };

    toggleBookmark(item);
    loadData();
  }

  function handleAddDefaultBookmark() {
    addDefaultInitialBookmark();
    loadData();
  }

  function handleClearAll() {
    if (confirm('Clear all bookmarks?')) {
      clearBookmarks();
      loadData();
    }
  }

  function handleRemoveBookmark(id: string, e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    removeBookmark(id);
    loadData();
  }

  function handleRemoveStarred(id: string, e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    removeStarred(id);
    loadData();
  }

  function formatTime(timestamp: number): string {
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
  }

  function handleSentenceClick(e: MouseEvent, targetPath: string) {
    close();
    try {
      const targetUrl = new URL(targetPath, window.location.origin);
      if (targetUrl.pathname === window.location.pathname) {
        e.preventDefault();
        window.history.pushState(null, '', targetPath);
        if (typeof (window as any).__highlightTargetSentence === 'function') {
          (window as any).__highlightTargetSentence();
        } else {
          window.dispatchEvent(new CustomEvent('highlight-sentence'));
        }
      }
    } catch (err) {}
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      close();
    }
  }

  onMount(() => {
    loadData();

    const handleBookmarksUpdate = () => { loadData(); };
    const handleStarredUpdate = () => { starred = getStarred(); };
    const handleOpenRequest = (e: any) => {
      open(e?.detail?.tab || 'bookmarks');
    };

    window.addEventListener('vedic-bookmarks-updated', handleBookmarksUpdate);
    window.addEventListener('vedic-starred-updated', handleStarredUpdate);
    window.addEventListener('open-bookmarks-modal', handleOpenRequest);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      window.removeEventListener('vedic-bookmarks-updated', handleBookmarksUpdate);
      window.removeEventListener('vedic-starred-updated', handleStarredUpdate);
      window.removeEventListener('open-bookmarks-modal', handleOpenRequest);
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

<!-- Header Icon Trigger -->
<button
  type="button"
  on:click={() => open('bookmarks')}
  class="relative flex items-center justify-center p-2 rounded-lg text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-amber-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition font-sans cursor-pointer"
  title="Saved Bookmarks & Starred Sentences"
  aria-label="Saved Bookmarks and Starred Sentences"
>
  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
  </svg>
  {#if bookmarks.length + starred.length > 0}
    <span class="absolute -top-1 -right-1 w-4 h-4 bg-amber-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center shadow-xs">
      {bookmarks.length + starred.length}
    </span>
  {/if}
</button>

<!-- Modal Overlay: Portaled to document.body and strictly centered -->
{#if isOpen}
  <div
    use:portal
    class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-stone-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
    role="dialog"
    aria-modal="true"
    aria-label="Bookmarks and Saved Sentences"
    tabindex="-1"
    on:click={(e) => { if (e.target === e.currentTarget) close(); }}
  >
    <div
      class="bg-white dark:bg-[#181614] rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 w-full max-w-lg my-auto flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 max-h-[85vh]"
    >
      <!-- Header with Tabs -->
      <div class="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-stone-100 dark:border-stone-800/80 flex items-center justify-between gap-3 bg-stone-50/50 dark:bg-stone-900/40">
        <div class="flex items-center gap-1.5 sm:gap-2">
          <!-- Verses Tab -->
          <button
            type="button"
            on:click={() => { activeTab = 'bookmarks'; }}
            class={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'bookmarks'
                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 shadow-2xs font-semibold'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
            }`}
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
            <span>Shlokas</span>
            <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-stone-200/60 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
              {bookmarks.length}
            </span>
          </button>

          <!-- Sentences Tab -->
          <button
            type="button"
            on:click={() => { activeTab = 'starred'; }}
            class={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'starred'
                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 shadow-2xs font-semibold'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
            }`}
          >
            <svg class="w-3.5 h-3.5 text-amber-500 fill-amber-500" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            <span>Sentences</span>
            <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-stone-200/60 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
              {starred.length}
            </span>
          </button>
        </div>

        <button
          type="button"
          on:click={close}
          class="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
          aria-label="Close dialog"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Current Location & 1-Click Action Bar -->
      <div class="px-4 py-2 sm:px-5 border-b border-stone-100 dark:border-stone-800/80 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-3 text-xs font-sans">
        <div class="min-w-0 flex items-center gap-1.5">
          <span class="text-amber-800 dark:text-amber-400 font-bold shrink-0">📍</span>
          <span class="font-serif font-bold text-stone-900 dark:text-stone-100 truncate">
            {currentPageRef || lastRead?.ref || 'Bhagavad-gītā 1.1'}
          </span>
        </div>

        <div class="shrink-0 flex items-center gap-2">
          {#if currentReadingPath.startsWith('/library/') && currentReadingPath !== '/library'}
            <button
              type="button"
              on:click={handleBookmarkCurrentPage}
              class={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer flex items-center gap-1 ${
                isCurrentPageBookmarked
                  ? 'bg-amber-200/90 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200'
                  : 'bg-amber-700 hover:bg-amber-800 text-white shadow-2xs'
              }`}
            >
              <span>{isCurrentPageBookmarked ? 'Bookmarked ✓' : '+ Bookmark Page'}</span>
            </button>
          {:else}
            <a
              href={lastRead?.path || '/library/bg/1/1'}
              on:click={close}
              class="px-2.5 py-1 rounded-md bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium transition flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <span>Resume &rarr;</span>
            </a>
          {/if}
        </div>
      </div>

      <!-- Content List -->
      <div class="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 font-sans">
        {#if activeTab === 'bookmarks'}
          <!-- Compact Shloka Bookmarks (Showing only where that shloka is located) -->
          {#if bookmarks.length === 0}
            <div class="text-center py-8 px-4 space-y-2.5 rounded-xl border border-dashed border-stone-200 dark:border-stone-800">
              <h3 class="text-sm font-serif font-bold text-stone-900 dark:text-stone-100">No Saved Bookmarks</h3>
              <p class="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
                Bookmark verses as you read to quickly jump back to them.
              </p>
              <div class="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  on:click={handleAddDefaultBookmark}
                  class="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium transition cursor-pointer"
                >
                  + Bookmark Bhagavad-gītā 1.1
                </button>
              </div>
            </div>
          {:else}
            <div class="space-y-1.5">
              {#each bookmarks as b}
                <!-- Clean, compact single-line shloka bookmark: shows ONLY where that shloka is located -->
                <div class="group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-stone-200/70 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-600 bg-stone-50/50 dark:bg-stone-900/40 hover:bg-amber-50/30 dark:hover:bg-amber-950/20 transition">
                  <a href={b.path} on:click={close} class="flex-1 min-w-0 flex items-center gap-2.5 cursor-pointer">
                    <span class="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <svg class="w-3 h-3 fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400" viewBox="0 0 24 24">
                        <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                      </svg>
                    </span>
                    <div class="min-w-0 flex-1 flex items-baseline justify-between gap-2">
                      <span class="font-serif font-bold text-sm text-stone-900 dark:text-stone-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 truncate">
                        {b.ref}
                      </span>
                      {#if b.title}
                        <span class="text-xs text-stone-500 dark:text-stone-400 font-sans truncate shrink-0">
                          {b.title}
                        </span>
                      {/if}
                    </div>
                  </a>

                  <button
                    type="button"
                    on:click={(e) => handleRemoveBookmark(b.id, e)}
                    class="p-1 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0 cursor-pointer"
                    title="Remove bookmark"
                    aria-label="Remove bookmark"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              {/each}
            </div>
          {/if}
        {:else}
          <!-- Bookmarked Sentences (Shows ONLY 1 line, clicking redirects and scrolls directly to that sentence on page) -->
          {#if starred.length === 0}
            <div class="text-center py-8 px-4 space-y-2.5 rounded-xl border border-dashed border-stone-200 dark:border-stone-800">
              <h3 class="text-sm font-serif font-bold text-stone-900 dark:text-stone-100">No Sentences Bookmarked</h3>
              <p class="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
                Highlight any sentence while reading to bookmark it. Clicking it will scroll directly to that sentence.
              </p>
            </div>
          {:else}
            <div class="space-y-1.5">
              {#each starred as s}
                <!-- 1-Line Sentence Bookmark: redirects and scrolls directly to where the sentence is located on the page -->
                <div class="group flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-stone-200/70 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-600 bg-stone-50/50 dark:bg-stone-900/40 hover:bg-amber-50/30 dark:hover:bg-amber-950/20 transition">
                  <a
                    href={s.path}
                    on:click={(e) => handleSentenceClick(e, s.path)}
                    class="flex-1 min-w-0 cursor-pointer flex flex-col gap-0.5"
                    title="Click to jump directly to this sentence on the page"
                  >
                    <div class="flex items-center gap-1.5">
                      <span class="font-serif font-bold text-xs text-amber-900 dark:text-amber-300 shrink-0">
                        {s.ref}
                      </span>
                      <span class="text-[10px] text-stone-400 dark:text-stone-500 shrink-0">
                        • {formatTime(s.timestamp)}
                      </span>
                    </div>

                    <!-- Strictly 1 Line Preview with ellipsis -->
                    <div class="text-xs sm:text-sm font-serif italic text-stone-700 dark:text-stone-300 truncate pl-1 border-l-2 border-amber-400">
                      “{s.text}”
                    </div>
                  </a>

                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      on:click={(e) => {
                        e.stopPropagation();
                        close();
                        window.dispatchEvent(new CustomEvent('open-quote-card', {
                          detail: {
                            ref: s.ref,
                            quote: s.text,
                            author: `${s.ref} • Bhagavad-gītā As It Is`
                          }
                        }));
                      }}
                      class="p-1 text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-md hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                      title="Create social quote card image"
                      aria-label="Create social quote card image"
                    >
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      on:click={(e) => handleRemoveStarred(s.id, e)}
                      class="p-1 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      title="Remove sentence"
                      aria-label="Remove sentence"
                    >
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        {/if}
      </div>

      <!-- Footer -->
      <div class="px-4 py-2.5 sm:px-5 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between bg-stone-50/50 dark:bg-stone-900/40">
        <span>Stored offline on this device</span>
        <button
          type="button"
          on:click={close}
          class="text-xs text-amber-800 dark:text-amber-400 hover:underline font-medium cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  </div>
{/if}
