<script lang="ts">
  import { onMount } from 'svelte';

  let isFullWidth: boolean = true;
  let isFullscreen: boolean = false;

  function toggle() {
    if (typeof document === 'undefined') return;

    // Toggle full width container
    isFullWidth = !isFullWidth;
    if (isFullWidth) {
      document.documentElement.removeAttribute('data-reader-width');
      document.documentElement.setAttribute('data-reader-width', 'full');
      try { localStorage.setItem('reader_full_width', 'full'); } catch (e) {}
    } else {
      document.documentElement.removeAttribute('data-reader-width');
      document.documentElement.setAttribute('data-reader-width', 'boxed');
      try { localStorage.setItem('reader_full_width', 'boxed'); } catch (e) {}
    }

    // Toggle browser fullscreen if available
    try {
      if (!document.fullscreenElement && isFullWidth) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (document.fullscreenElement && !isFullWidth) {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch (e) {}

    window.dispatchEvent(new CustomEvent('reader-width-change', { detail: { isFullWidth } }));
  }

  onMount(() => {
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

    const handleFullscreenChange = () => {
      isFullscreen = !!document.fullscreenElement;
    };

    const handleWidthChange = (e: any) => {
      if (e.detail) {
        isFullWidth = !!e.detail.isFullWidth;
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('reader-width-change', handleWidthChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('reader-width-change', handleWidthChange);
    };
  });
</script>

<button
  type="button"
  on:click={toggle}
  class="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-amber-200 bg-stone-100 hover:bg-stone-200/80 dark:bg-stone-800 dark:hover:bg-stone-700/80 border border-stone-200 dark:border-stone-700 transition shadow-2xs font-medium cursor-pointer text-xs {isFullWidth ? 'text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700' : ''}"
  title={isFullWidth ? "Switch to Boxed Width" : "Switch to Full Width Content"}
  aria-label={isFullWidth ? "Switch to Boxed Width" : "Full Width Content"}
>
  {#if isFullWidth}
    <!-- Compress / Normal screen icon -->
    <svg class="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 9L4 4m0 0h5m-5 0v5m11-5l5 5m0-5h-5m5 0v5M9 15l-5 5m0 0h5m-5 0v-5m11 5l5-5m0 5h-5m5 0v-5" />
    </svg>
    <span class="hidden md:inline">Boxed Width</span>
  {:else}
    <!-- Expand / Fullscreen icon -->
    <svg class="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
    <span class="hidden md:inline">Full Width</span>
  {/if}
</button>
