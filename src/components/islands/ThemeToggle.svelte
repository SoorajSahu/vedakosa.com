<script lang="ts">
  import { onMount } from 'svelte';

  let isDark: boolean = false;

  function applyTheme(dark: boolean) {
    isDark = dark;
    if (typeof document !== 'undefined') {
      if (dark) {
        document.documentElement.classList.add('dark');
        try {
          localStorage.setItem('theme', 'dark');
        } catch (e) {}
      } else {
        document.documentElement.classList.remove('dark');
        try {
          localStorage.setItem('theme', 'light');
        } catch (e) {}
      }
    }
  }

  function toggle() {
    applyTheme(!isDark);
  }

  onMount(() => {
    // Check document class first (set by inline <head> script)
    if (document.documentElement.classList.contains('dark')) {
      isDark = true;
      return;
    }

    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark') {
        applyTheme(true);
      } else if (saved === 'light') {
        applyTheme(false);
      } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        applyTheme(true);
      }
    } catch (e) {}

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem('theme')) {
          applyTheme(e.matches);
        }
      } catch (err) {}
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  });
</script>

<button
  on:click={toggle}
  type="button"
  class="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-amber-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
  title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
>
  {#if isDark}
    <!-- Sun icon for switching back to light mode -->
    <svg class="w-4 h-4 text-amber-300 transition-transform duration-200 rotate-0 hover:rotate-45" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 9h-1m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  {:else}
    <!-- Moon icon for switching to dark mode -->
    <svg class="w-4 h-4 text-stone-600 hover:text-amber-800 transition-transform duration-200 -rotate-12 hover:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
    </svg>
  {/if}
</button>
