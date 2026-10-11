<script lang="ts">
  import { onMount } from 'svelte';

  export let isOpen = false;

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

  function open() {
    isOpen = true;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }
  }

  function close() {
    isOpen = false;
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      close();
    }
  }

  function openSearch() {
    close();
    window.dispatchEvent(new CustomEvent('open-search-modal'));
  }

  function openBookmarks() {
    close();
    window.dispatchEvent(new CustomEvent('open-bookmarks-modal'));
  }

  onMount(() => {
    const handleOpen = () => open();
    const handleClose = () => close();

    window.addEventListener('open-mobile-sidebar', handleOpen);
    window.addEventListener('close-mobile-sidebar', handleClose);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      window.removeEventListener('open-mobile-sidebar', handleOpen);
      window.removeEventListener('close-mobile-sidebar', handleClose);
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

<!-- Mobile Navigation Drawer -->
{#if isOpen}
  <div use:portal class="fixed inset-0 z-50 overflow-hidden md:hidden">
    <!-- Backdrop overlay -->
    <div
      role="button"
      tabindex="0"
      aria-label="Close sidebar overlay"
      on:click={close}
      on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && close()}
      class="fixed inset-0 bg-stone-950/60 dark:bg-black/80 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in cursor-pointer"
    ></div>

    <!-- Sliding Sidebar Panel -->
    <div
      class="fixed inset-y-0 left-0 max-w-xs w-full bg-[#fcfbf7] dark:bg-[#141210] border-r border-stone-200/80 dark:border-stone-800/80 shadow-2xl flex flex-col justify-between z-10 animate-in slide-in-from-left duration-250 ease-out"
    >
      <!-- Header -->
      <div class="p-5 border-b border-stone-200/60 dark:border-stone-800/60 flex items-center justify-between">
        <a href="/" on:click={close} class="flex items-center gap-2.5 group">
          <div class="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center font-serif text-base font-bold shadow-xs">
            ॐ
          </div>
          <div class="flex flex-col">
            <span class="font-serif text-stone-900 dark:text-stone-100 font-bold tracking-tight text-base leading-tight">
              VedaKosa
            </span>
            <span class="text-[10px] uppercase font-sans tracking-widest text-stone-400 dark:text-stone-500 font-medium">
              vedakosa.com
            </span>
          </div>
        </a>

        <!-- Close button -->
        <button
          type="button"
          on:click={close}
          aria-label="Close navigation sidebar"
          class="w-8 h-8 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800/60 flex items-center justify-center transition cursor-pointer"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Scrollable Navigation Area -->
      <div class="flex-1 overflow-y-auto px-4 py-5 space-y-6 text-xs font-sans">
        <!-- Quick Action Buttons -->
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            on:click={openSearch}
            class="p-2.5 rounded-xl bg-white dark:bg-[#1c1917] border border-stone-200/80 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:border-amber-400 dark:hover:border-amber-600 transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer font-medium"
          >
            <svg class="w-4 h-4 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span>Search</span>
          </button>

          <button
            type="button"
            on:click={openBookmarks}
            class="p-2.5 rounded-xl bg-white dark:bg-[#1c1917] border border-stone-200/80 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:border-amber-400 dark:hover:border-amber-600 transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer font-medium"
          >
            <svg class="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
            <span>Bookmarks</span>
          </button>
        </div>

        <!-- Scripture Links -->
        <div class="space-y-1.5">
          <div class="px-2 text-[10px] uppercase tracking-wider text-amber-800 dark:text-amber-400 font-bold">
            Scriptures
          </div>
          <nav class="space-y-0.5">
            <a
              href="/"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>Home</span>
            </a>

            <a
              href="/library"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <span>Scripture Library</span>
            </a>

            <a
              href="/library/bg"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <span class="w-4 text-center font-serif text-amber-700 dark:text-amber-400 font-bold">ॐ</span>
              <span>Bhagavad-gītā As It Is</span>
            </a>

            <a
              href="/offline"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Offline Storage Status</span>
            </a>
          </nav>
        </div>

        <!-- Information & Legal Links -->
        <div class="space-y-1.5 pt-2 border-t border-stone-200/60 dark:border-stone-800/60">
          <div class="px-2 text-[10px] uppercase tracking-wider text-amber-800 dark:text-amber-400 font-bold">
            Platform &amp; Legal
          </div>
          <nav class="space-y-0.5">
            <a
              href="/about"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>About Us</span>
            </a>

            <a
              href="/contact"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span>Contact Us</span>
            </a>

            <a
              href="/terms"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Terms &amp; Conditions</span>
            </a>

            <a
              href="/privacy"
              on:click={close}
              class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition font-medium"
            >
              <svg class="w-4 h-4 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span>Privacy Policy</span>
            </a>
          </nav>
        </div>
      </div>

      <!-- Drawer Footer -->
      <div class="p-4 border-t border-stone-200/60 dark:border-stone-800/60 bg-[#f9f7f2]/60 dark:bg-[#100f0e]/60 space-y-2 text-center">
        <p class="font-serif italic text-[11px] text-amber-900/70 dark:text-amber-300/70">
          सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः
        </p>
        <p class="text-[10px] text-stone-400 dark:text-stone-500 font-sans">
          vedakosa.com &bull; Distraction-Free Vedic Wisdom
        </p>
      </div>
    </div>
  </div>
{/if}
