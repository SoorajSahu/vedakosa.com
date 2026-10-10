<script lang="ts">
  import { onMount } from 'svelte';
  import { SUPPORTED_SCRIPTS } from '../../lib/scripts';
  import { dbClient } from '../../lib/db-client';

  export let defaultScript: string = 'Deva';
  export let text: string = '';
  export let iastText: string = '';

  let currentScript: string = defaultScript;

  async function switchScript(targetScriptCode: string) {
    currentScript = targetScriptCode;
    const selected = SUPPORTED_SCRIPTS.find((s) => s.code === targetScriptCode);
    if (!selected) return;

    try {
      localStorage.setItem('preferred_indic_script', targetScriptCode);
    } catch (e) {
      // Ignore localStorage errors
    }

    const verseEl = document.getElementById('verse-devanagari');
    if (verseEl && text) {
      if (targetScriptCode === 'IAST' && iastText) {
        verseEl.textContent = iastText;
      } else {
        const targetScheme = selected.sanscriptScheme;
        try {
          const converted = await dbClient.transliterate(text, 'devanagari', targetScheme);
          if (verseEl) verseEl.textContent = converted;
        } catch (e) {
          const { transliterate } = await import('../../lib/translit');
          if (verseEl) verseEl.textContent = await transliterate(text, 'devanagari', targetScheme);
        }
      }
    }

    // Also update any original word elements in synonyms if marked
    const synEls = document.querySelectorAll('[data-original-sanskrit]');
    if (synEls.length > 0) {
      const { transliterate } = await import('../../lib/translit');
      for (const el of Array.from(synEls)) {
        const orig = el.getAttribute('data-original-sanskrit');
        if (orig) {
          el.textContent = await transliterate(orig, 'devanagari', selected.sanscriptScheme);
        }
      }
    }
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem('preferred_indic_script');
      if (saved && saved !== currentScript && SUPPORTED_SCRIPTS.some((s) => s.code === saved)) {
        switchScript(saved);
      }
    } catch (e) {
      // Ignore
    }
  });
</script>

<div class="inline-flex items-center gap-1.5">
  <label for="script-select" class="text-xs font-sans text-stone-500 dark:text-stone-400 hidden sm:inline">Script:</label>
  <select
    id="script-select"
    bind:value={currentScript}
    on:change={() => switchScript(currentScript)}
    class="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 rounded-md px-2 py-1 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xs"
    aria-label="Select Indic Script"
  >
    {#each SUPPORTED_SCRIPTS as s}
      <option value={s.code} class="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">{s.name}</option>
    {/each}
  </select>
</div>
