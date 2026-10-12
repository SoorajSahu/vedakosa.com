<script lang="ts">
  import { onMount } from 'svelte';

  export let prevUrl: string = '';
  export let nextUrl: string = '';
  export let prevLabel: string = '';
  export let nextLabel: string = '';

  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let startTime = 0;
  let isSwiping = false;
  let swipeDirection: 'left' | 'right' | null = null;
  let swipeDistance = 0;
  let isNavigating = false;
  let boundaryNotice: string | null = null;
  let boundaryTimer: any = null;

  function resetState() {
    startX = 0;
    startY = 0;
    currentX = 0;
    currentY = 0;
    startTime = 0;
    isSwiping = false;
    swipeDirection = null;
    swipeDistance = 0;
  }

  function triggerNavigation(url: string, direction: 'prev' | 'next') {
    if (!url) {
      boundaryNotice = direction === 'next' ? 'End of Chapter' : 'Beginning of Chapter';
      if (boundaryTimer) clearTimeout(boundaryTimer);
      boundaryTimer = setTimeout(() => {
        boundaryNotice = null;
      }, 1800);
      resetState();
      return;
    }

    isNavigating = true;
    if (typeof window !== 'undefined') {
      window.location.href = url;
    }
  }

  function onTouchStart(e: TouchEvent) {
    if (isNavigating) return;
    if (e.touches.length !== 1) return;

    const target = e.target as HTMLElement;
    // Don't hijack interaction on interactive components or open modals
    if (target.closest('button, input, textarea, select, a, [role="dialog"], [role="button"], canvas')) {
      return;
    }

    const touch = e.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    currentX = touch.clientX;
    currentY = touch.clientY;
    startTime = Date.now();
    isSwiping = false;
    swipeDirection = null;
    swipeDistance = 0;
  }

  function onTouchMove(e: TouchEvent) {
    if (isNavigating || startX === 0) return;
    const touch = e.touches[0];
    currentX = touch.clientX;
    currentY = touch.clientY;

    const diffX = currentX - startX;
    const diffY = currentY - startY;

    if (!isSwiping) {
      // If vertical scroll dominates, cancel horizontal swipe to avoid interrupting reading scroll
      if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 12) {
        startX = 0;
        return;
      }

      // If horizontal movement is deliberate and dominant
      if (Math.abs(diffX) > 22 && Math.abs(diffX) > Math.abs(diffY) * 1.4) {
        // Don't swipe if user has selected text
        if (typeof window !== 'undefined' && window.getSelection()?.toString()?.trim().length) {
          startX = 0;
          return;
        }
        isSwiping = true;
      }
    }

    if (isSwiping) {
      swipeDistance = Math.abs(diffX);
      swipeDirection = diffX < 0 ? 'left' : 'right';
    }
  }

  function onTouchEnd(e: TouchEvent) {
    if (!isSwiping || isNavigating) {
      resetState();
      return;
    }

    const diffX = currentX - startX;
    const diffY = currentY - startY;
    const elapsed = Date.now() - startTime;
    const threshold = 55; // 55px horizontal threshold

    const isHorizontalDominant = Math.abs(diffX) > Math.abs(diffY) * 1.35;
    const isValidDistance = Math.abs(diffX) >= threshold;
    const isValidSpeed = elapsed < 800; // Swipe within 800ms

    if (isHorizontalDominant && isValidDistance && isValidSpeed) {
      if (diffX < 0) {
        // Swipe Right to Left (finger moved left) -> Next Verse
        triggerNavigation(nextUrl, 'next');
      } else {
        // Swipe Left to Right (finger moved right) -> Previous Verse
        triggerNavigation(prevUrl, 'prev');
      }
    } else {
      resetState();
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (isNavigating) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'ArrowRight' && nextUrl) {
      triggerNavigation(nextUrl, 'next');
    } else if (e.key === 'ArrowLeft' && prevUrl) {
      triggerNavigation(prevUrl, 'prev');
    }
  }

  onMount(() => {
    // 1. Prefetch adjacent verse URLs for instant navigation
    if (typeof document !== 'undefined') {
      [prevUrl, nextUrl].filter(Boolean).forEach((url) => {
        try {
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.href = url;
          document.head.appendChild(link);
        } catch (e) {}
      });
    }

    // 2. Attach global touch and keyboard event listeners
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      if (boundaryTimer) clearTimeout(boundaryTimer);
    };
  });
</script>

<!-- Swipe Page-Turn Live Indicator on mobile -->
{#if isSwiping && swipeDistance > 30}
  {#if swipeDirection === 'left'}
    <!-- Swiping Right-to-Left: Turning towards NEXT verse -->
    <div
      class="fixed right-3 top-1/2 -translate-y-1/2 z-[110] flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-600/95 dark:bg-amber-600/95 text-white font-sans text-xs font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-right-3 duration-100 border border-amber-300/80 pointer-events-none select-none"
    >
      <span>{nextLabel ? `Next: ${nextLabel}` : 'Next Verse'}</span>
      <span class="text-sm font-bold">&rarr;</span>
    </div>
  {:else if swipeDirection === 'right'}
    <!-- Swiping Left-to-Right: Turning towards PREVIOUS verse -->
    <div
      class="fixed left-3 top-1/2 -translate-y-1/2 z-[110] flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-600/95 dark:bg-amber-600/95 text-white font-sans text-xs font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-left-3 duration-100 border border-amber-300/80 pointer-events-none select-none"
    >
      <span class="text-sm font-bold">&larr;</span>
      <span>{prevLabel ? `Prev: ${prevLabel}` : 'Previous Verse'}</span>
    </div>
  {/if}
{/if}

<!-- Boundary Notice (First or last verse in chapter) -->
{#if boundaryNotice}
  <div
    class="fixed bottom-20 left-1/2 -translate-x-1/2 z-[110] px-4 py-2 rounded-full bg-stone-900/95 text-amber-200 font-sans text-xs font-medium shadow-2xl border border-amber-500/50 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150 pointer-events-none select-none"
  >
    <span>📖 {boundaryNotice}</span>
  </div>
{/if}
