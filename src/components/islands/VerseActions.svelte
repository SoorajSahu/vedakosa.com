<script lang="ts">
  import { onMount } from 'svelte';
  import {
    isBookmarked,
    toggleBookmark,
    addStarred,
    removeStarred,
    isStarred,
    setLastRead,
    type BookmarkItem
  } from '../../lib/bookmarks';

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

  export let bookSlug: string;
  export let chapterNum: string;
  export let unit: string;
  export let ref: string;
  export let title: string;
  export let translation: string;
  export let devanagari: string = '';
  export let path: string;

  let rootEl: HTMLElement;
  let bookmarked = false;
  let starred = false;
  let copied = false;
  let toastMessage: string | null = null;
  let toastTimer: any = null;

  function openQuoteCardForVerse() {
    window.dispatchEvent(
      new CustomEvent('open-quote-card', {
        detail: {
          ref,
          sanskrit: devanagari,
          quote: translation,
          author: `${ref} • Bhagavad-gītā As It Is`
        }
      })
    );
  }

  function openQuoteCardForSelectedText() {
    if (!selectedText) return;
    window.dispatchEvent(
      new CustomEvent('open-quote-card', {
        detail: {
          ref,
          sanskrit: '',
          quote: selectedText,
          author: `${ref} • Bhagavad-gītā As It Is`
        }
      })
    );
    showHighlightFloating = false;
    window.getSelection()?.removeAllRanges();
  }

  let selectedText = '';
  let showHighlightFloating = false;
  let floatingPos = { top: 0, left: 0 };
  let selectionDebounceTimer: any = null;

  const unitId = `${bookSlug}-${chapterNum}-${unit}`;

  function showToast(msg: string) {
    toastMessage = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = null;
    }, 2400);
  }

  function checkStatus() {
    bookmarked = isBookmarked(unitId) || isBookmarked(path);
    starred = isStarred(unitId) || isStarred(`star-${unitId}`);
  }

  function handleToggleBookmark() {
    const item: BookmarkItem = {
      id: unitId,
      bookSlug,
      chapterNum,
      unit,
      ref,
      title,
      snippet: translation ? translation.substring(0, 160) + '...' : '',
      path,
      timestamp: Date.now()
    };
    const newState = toggleBookmark(item);
    bookmarked = newState;
    showToast(newState ? `🔖 Bookmarked ${ref}` : 'Bookmark removed');
  }

  function handleToggleStar() {
    if (starred) {
      removeStarred(unitId);
      removeStarred(`star-${unitId}`);
      starred = false;
      showToast('Removed from Starred');
    } else {
      addStarred({
        id: `star-${unitId}`,
        unitId,
        ref,
        text: translation,
        type: 'verse',
        path,
        timestamp: Date.now()
      });
      starred = true;
      showToast(`⭐ Added ${ref} to Starred`);
    }
  }

  async function handleCopy() {
    try {
      const textToCopy = `${ref}\n\n"${translation}"\n\nRead more at ${window.location.href}`;
      await navigator.clipboard.writeText(textToCopy);
      copied = true;
      showToast('Copied verse to clipboard');
      setTimeout(() => { copied = false; }, 2000);
    } catch (e) {}
  }

  function handleSelection() {
    if (typeof window === 'undefined') return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      showHighlightFloating = false;
      selectedText = '';
      return;
    }

    const text = selection.toString().trim();
    if (text.length > 3) {
      // If inside chapter view with multiple verses, ensure selection belongs to this verse
      if (rootEl) {
        const article = rootEl.closest('article');
        if (article) {
          const anchor = selection.anchorNode;
          const focus = selection.focusNode;
          const isInside = (anchor && article.contains(anchor)) || (focus && article.contains(focus));
          if (!isInside) {
            showHighlightFloating = false;
            selectedText = '';
            return;
          }
        }
      }

      selectedText = text;
      try {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          const clampedX = Math.max(100, Math.min(window.innerWidth - 100, rect.left + rect.width / 2));
          floatingPos = {
            top: Math.max(12, rect.top - 46),
            left: clampedX
          };
          showHighlightFloating = true;
        }
      } catch (e) {
        showHighlightFloating = true;
      }
    } else {
      showHighlightFloating = false;
      selectedText = '';
    }
  }

  function handleSelectionDebounced() {
    if (selectionDebounceTimer) clearTimeout(selectionDebounceTimer);
    selectionDebounceTimer = setTimeout(() => {
      handleSelection();
    }, 100);
  }

  function starSelectedText() {
    if (!selectedText) return;
    const cleanSnippet = selectedText.slice(0, 75).trim();
    const encoded = encodeURIComponent(cleanSnippet);
    const targetPath = `${path}?hl=${encoded}#:~:text=${encoded}`;

    addStarred({
      id: `hl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      unitId,
      ref,
      text: selectedText,
      type: 'quote',
      path: targetPath,
      timestamp: Date.now()
    });
    showHighlightFloating = false;
    showToast('🔖 Sentence bookmarked');
    window.getSelection()?.removeAllRanges();
  }

  onMount(() => {
    checkStatus();
    setLastRead(path, ref, title);

    const handleBookmarksUpdate = () => { checkStatus(); };
    const handleStarredUpdate = () => { checkStatus(); };

    window.addEventListener('vedic-bookmarks-updated', handleBookmarksUpdate);
    window.addEventListener('vedic-starred-updated', handleStarredUpdate);

    // Support mouse, touch end, and mobile selectionchange
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('touchend', handleSelectionDebounced);
    document.addEventListener('selectionchange', handleSelectionDebounced);

    return () => {
      window.removeEventListener('vedic-bookmarks-updated', handleBookmarksUpdate);
      window.removeEventListener('vedic-starred-updated', handleStarredUpdate);
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('touchend', handleSelectionDebounced);
      document.removeEventListener('selectionchange', handleSelectionDebounced);
      if (selectionDebounceTimer) clearTimeout(selectionDebounceTimer);
    };
  });
</script>

<!-- Floating Highlight Actions on text selection (Custom action bar for Bookmark & Quote Card) -->
{#if showHighlightFloating}
  <div
    use:portal
    on:pointerdown|stopPropagation
    on:touchstart|stopPropagation
    on:mousedown|stopPropagation
    class="fixed z-[150] bottom-6 inset-x-0 mx-auto w-fit max-w-[94vw] sm:bottom-auto sm:inset-x-auto shadow-2xl rounded-full bg-stone-900/95 dark:bg-stone-100/95 text-white dark:text-stone-900 px-3 py-1.5 text-xs font-sans flex items-center gap-1.5 border border-amber-400 backdrop-blur-md animate-in slide-in-from-bottom-3 sm:zoom-in-95 duration-150 select-none"
    style={typeof window !== 'undefined' && window.innerWidth >= 640
      ? `top: ${floatingPos.top}px; left: ${floatingPos.left}px; transform: translateX(-50%);`
      : undefined}
  >
    <!-- Bookmark Button -->
    <button
      type="button"
      class="px-2.5 py-1 rounded-full hover:bg-stone-800 dark:hover:bg-stone-200 transition flex items-center gap-1.5 cursor-pointer font-medium active:scale-95"
      on:click={starSelectedText}
      title="Save sentence to your offline bookmarks"
    >
      <svg class="w-3.5 h-3.5 text-amber-400 fill-amber-400" viewBox="0 0 24 24">
        <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
      </svg>
      <span>Bookmark</span>
    </button>

    <div class="w-px h-3.5 bg-stone-700 dark:bg-stone-300"></div>

    <!-- Quote Card Button -->
    <button
      type="button"
      class="px-2.5 py-1 rounded-full hover:bg-stone-800 dark:hover:bg-stone-200 transition flex items-center gap-1.5 cursor-pointer font-medium text-amber-300 dark:text-amber-800 active:scale-95"
      on:click={openQuoteCardForSelectedText}
      title="Create beautiful social screenshot / quote image"
    >
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
      <span>Quote Card</span>
    </button>

    <div class="w-px h-3.5 bg-stone-700 dark:bg-stone-300"></div>

    <!-- Dismiss Button -->
    <button
      type="button"
      class="p-1 rounded-full text-stone-400 hover:text-white dark:hover:text-stone-900 transition cursor-pointer"
      on:click={() => { showHighlightFloating = false; }}
      title="Dismiss"
      aria-label="Dismiss selection menu"
    >
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </div>
{/if}

<!-- Reader Action Buttons Bar -->
<div bind:this={rootEl} class="flex items-center gap-1.5 font-sans">
  <!-- Quote Card / Social Image Button -->
  <button
    type="button"
    on:click={openQuoteCardForVerse}
    class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/80 transition cursor-pointer shadow-2xs"
    title="Create high-res quote image for WhatsApp status or Instagram"
  >
    <svg class="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
    <span class="hidden sm:inline">Quote Card</span>
  </button>

  <!-- Bookmark Button -->
  <button
    type="button"
    on:click={handleToggleBookmark}
    class={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
      bookmarked
        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80 border border-transparent'
    }`}
    title={bookmarked ? 'Page is bookmarked (Click to remove)' : 'Bookmark this page'}
  >
    <svg class={`w-4 h-4 ${bookmarked ? 'fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
    </svg>
    <span class="hidden sm:inline">{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
  </button>

  <!-- Star Button -->
  <button
    type="button"
    on:click={handleToggleStar}
    class={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
      starred
        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80 border border-transparent'
    }`}
    title={starred ? 'Verse is in your starred quotes' : 'Star this verse'}
  >
    <svg class={`w-4 h-4 ${starred ? 'fill-amber-500 text-amber-500' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
    </svg>
    <span class="hidden sm:inline">{starred ? 'Starred' : 'Star'}</span>
  </button>

  <!-- Copy Button -->
  <button
    type="button"
    on:click={handleCopy}
    class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition cursor-pointer"
    title="Copy verse and translation"
  >
    {#if copied}
      <svg class="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
      </svg>
      <span class="text-emerald-700 dark:text-emerald-400 hidden sm:inline">Copied!</span>
    {:else}
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
      </svg>
      <span class="hidden sm:inline">Copy</span>
    {/if}
  </button>
</div>

<!-- Floating toast notification on action -->
{#if toastMessage}
  <div class="fixed bottom-6 right-6 z-50 bg-stone-900/95 dark:bg-stone-100/95 text-stone-100 dark:text-stone-900 text-xs px-3.5 py-2 rounded-xl shadow-xl flex items-center gap-2 border border-stone-700/50 dark:border-stone-300/50 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2 duration-150 font-sans font-medium pointer-events-none">
    <span>{toastMessage}</span>
  </div>
{/if}
