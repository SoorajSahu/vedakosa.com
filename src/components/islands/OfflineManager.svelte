<script lang="ts">
  import { onMount } from 'svelte';

  let isOnline = true;
  let hasUpdate = false;
  let swRegistration: ServiceWorkerRegistration | null = null;

  async function registerPWA() {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const { Workbox } = await import('workbox-window');
        const wb = new Workbox('/sw.js');

        wb.addEventListener('waiting', () => {
          hasUpdate = true;
        });

        wb.addEventListener('activated', (event) => {
          if (!event.isUpdate) {
            console.log('Vedic Reader PWA ready for offline use.');
          }
        });

        swRegistration = (await wb.register()) || null;
      } catch (err) {
        console.warn('PWA ServiceWorker registration error:', err);
      }
    }
  }

  function reloadApp() {
    if (swRegistration && swRegistration.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  }

  onMount(() => {
    isOnline = navigator.onLine;

    const handleOnline = () => { isOnline = true; };
    const handleOffline = () => { isOnline = false; };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    registerPWA();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  });
</script>

<div class="inline-flex items-center gap-2 text-xs font-sans">
  {#if !isOnline}
    <span
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-medium"
      title="Operating in offline mode with cached scripture data"
    >
      <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
      Offline Mode
    </span>
  {/if}

  {#if hasUpdate}
    <button
      on:click={reloadApp}
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-200 transition text-[11px]"
    >
      Update Available (Reload)
    </button>
  {/if}
</div>
