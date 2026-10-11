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

  export let isOpen = false;
  export let scriptureRef = 'Bhagavad-gītā 10.9';
  export let sanskritText = '';
  export let quoteText = 'The thoughts of My pure devotees dwell in Me, their lives are fully devoted to My service, and they derive great satisfaction and bliss enlightening one another and conversing about Me.';
  export let author = 'Bhagavad-gītā As It Is • A.C. Bhaktivedanta Swami Prabhupāda';

  type ThemeType = 'parchment' | 'saffron' | 'night' | 'forest';
  type AspectRatioType = 'story' | 'square';

  let currentTheme: ThemeType = 'night';
  let currentRatio: AspectRatioType = 'square';
  let showSanskrit = true;
  let canvasEl: HTMLCanvasElement;
  let isGenerating = false;
  let copiedToast = false;
  let toastMessage = '';

  const themes = [
    { id: 'night', name: 'Temple Night', bgClass: 'bg-stone-900 border-amber-500' },
    { id: 'saffron', name: 'Saffron Divine', bgClass: 'bg-amber-900 border-amber-400' },
    { id: 'parchment', name: 'Ancient Parchment', bgClass: 'bg-amber-50 border-amber-700' },
    { id: 'forest', name: 'Sacred Forest', bgClass: 'bg-emerald-950 border-emerald-400' }
  ];

  export function open(data?: {
    ref?: string;
    sanskrit?: string;
    quote?: string;
    author?: string;
  }) {
    if (data) {
      if (data.ref) scriptureRef = data.ref;
      if (data.sanskrit !== undefined) sanskritText = data.sanskrit;
      if (data.quote) quoteText = data.quote;
      if (data.author) author = data.author;
    }
    showSanskrit = !!sanskritText && sanskritText.trim().length > 0;
    isOpen = true;
    setTimeout(() => {
      renderCanvas();
    }, 50);
  }

  export function close() {
    isOpen = false;
  }

  function showToast(msg: string) {
    toastMessage = msg;
    copiedToast = true;
    setTimeout(() => {
      copiedToast = false;
    }, 2500);
  }

  // Word-wrapping utility to calculate wrapped lines for HTML Canvas
  function getWrappedLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] {
    const paragraphs = text.split('\n');
    const lines: string[] = [];

    for (let p = 0; p < paragraphs.length; p++) {
      const paragraph = paragraphs[p].trim();
      if (!paragraph) {
        if (lines.length > 0 && p < paragraphs.length - 1) {
          lines.push('');
        }
        continue;
      }

      const words = paragraph.split(/\s+/);
      let line = '';

      for (let n = 0; n < words.length; n++) {
        const testLine = line ? `${line} ${words[n]}` : words[n];
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          lines.push(line);
          line = words[n];
        } else {
          line = testLine;
        }
      }
      if (line) {
        lines.push(line);
      }
    }
    return lines;
  }

  function renderCanvas() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const width = 1080;
    const height = currentRatio === 'story' ? 1920 : 1080;

    canvasEl.width = width;
    canvasEl.height = height;

    // Theme palette
    let bgGradStart = '#141210';
    let bgGradEnd = '#1c1917';
    let frameColor = '#d97706';
    let frameAccent = '#f59e0b';
    let textColor = '#f5f5f4';
    let quoteMarkColor = '#f59e0b';
    let refColor = '#fbbf24';
    let sanskritColor = '#fde68a';
    let footerColor = '#a8a29e';

    if (currentTheme === 'parchment') {
      bgGradStart = '#fcfbf7';
      bgGradEnd = '#f5eedb';
      frameColor = '#b45309';
      frameAccent = '#d97706';
      textColor = '#292524';
      quoteMarkColor = '#b45309';
      refColor = '#78350f';
      sanskritColor = '#92400e';
      footerColor = '#78716c';
    } else if (currentTheme === 'saffron') {
      bgGradStart = '#78350f';
      bgGradEnd = '#3f1704';
      frameColor = '#f59e0b';
      frameAccent = '#fbbf24';
      textColor = '#fffbeb';
      quoteMarkColor = '#fde047';
      refColor = '#fef08a';
      sanskritColor = '#fde68a';
      footerColor = '#fde68a';
    } else if (currentTheme === 'forest') {
      bgGradStart = '#062c24';
      bgGradEnd = '#021a15';
      frameColor = '#10b981';
      frameAccent = '#f59e0b';
      textColor = '#f0fdf4';
      quoteMarkColor = '#f59e0b';
      refColor = '#fde047';
      sanskritColor = '#a7f3d0';
      footerColor = '#6ee7b7';
    }

    // 1. Draw Background Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, bgGradStart);
    bgGrad.addColorStop(1, bgGradEnd);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Draw Decorative Border Frame
    const padding = 54;
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(padding, padding, width - padding * 2, height - padding * 2);

    // Inner thin border
    const innerPad = padding + 14;
    ctx.strokeStyle = frameAccent;
    ctx.lineWidth = 1;
    ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);

    // Corner decorative flourishes
    ctx.font = '24px serif';
    ctx.fillStyle = frameAccent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', innerPad, innerPad);
    ctx.fillText('✦', width - innerPad, innerPad);
    ctx.fillText('✦', innerPad, height - innerPad);
    ctx.fillText('✦', width - innerPad, height - innerPad);

    // 3. Header Emblem: Om & VedaKosa
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '36px "Noto Serif", Georgia, serif';
    ctx.fillStyle = refColor;
    ctx.fillText('ॐ', width / 2, padding + 54);

    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.letterSpacing = '6px';
    ctx.fillStyle = footerColor;
    ctx.fillText('VEDAKOSA', width / 2, padding + 96);
    ctx.letterSpacing = '0px';

    // Thin divider line under header
    ctx.beginPath();
    ctx.moveTo(width / 2 - 120, padding + 120);
    ctx.lineTo(width / 2 + 120, padding + 120);
    ctx.strokeStyle = frameAccent;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Available vertical bounds between header and footer
    const topLimit = padding + 140;
    const footerY = height - padding - 70;
    const bottomLimit = footerY - 55;
    const availableHeight = bottomLimit - topLimit;

    // Pre-calculate line wrapping & heights to achieve vertical centering of selected text
    const maxTextWidth = width - 240;

    // 1. Scripture Reference
    const hasRef = !!scriptureRef && scriptureRef.trim().length > 0;
    const refFontSize = 32;
    const refLineHeight = 40;
    let refLines: string[] = [];
    if (hasRef) {
      ctx.font = `bold ${refFontSize}px "Noto Serif", Georgia, serif`;
      refLines = getWrappedLines(ctx, scriptureRef.toUpperCase(), maxTextWidth);
    }
    const refHeight = refLines.length > 0 ? (refLines.length * refLineHeight + 14) : 0;

    // 2. Sanskrit text
    const hasSanskrit = showSanskrit && !!sanskritText && sanskritText.trim().length > 0;
    const sanskritFontSize = 28;
    const sanskritLineHeight = 44;
    let sanskritLines: string[] = [];
    if (hasSanskrit) {
      const cleanDeva = sanskritText.replace(/\r\n/g, '\n').replace(/\n\s*\n+/g, '\n').trim();
      ctx.font = `${sanskritFontSize}px "Noto Sans Devanagari", "Mangal", "Sanskrit Text", serif`;
      sanskritLines = getWrappedLines(ctx, cleanDeva, width - 220);
    }
    const sanskritHeight = (hasSanskrit && sanskritLines.length > 0)
      ? (sanskritLines.length * sanskritLineHeight + 38)
      : 0;

    // 3. Quote Mark
    const quoteMarkHeight = 56;

    // 4. Quote Text
    const quoteLen = quoteText.length;
    let quoteFontSize = 38;
    let quoteLineHeight = 58;

    if (quoteLen < 120) {
      quoteFontSize = currentRatio === 'story' ? 44 : 40;
      quoteLineHeight = Math.round(quoteFontSize * 1.5);
    } else if (quoteLen > 350) {
      quoteFontSize = 26;
      quoteLineHeight = 42;
    } else if (quoteLen > 220) {
      quoteFontSize = 30;
      quoteLineHeight = 48;
    }

    ctx.font = `italic ${quoteFontSize}px "Noto Serif", Georgia, serif`;
    let quoteLines = getWrappedLines(ctx, quoteText, maxTextWidth);
    let quoteTextHeight = quoteLines.reduce(
      (acc, l) => acc + (l ? quoteLineHeight : quoteLineHeight * 0.5),
      0
    );
    let totalContentHeight = refHeight + sanskritHeight + quoteMarkHeight + quoteTextHeight;

    // Downscale font size if text overflows available vertical height
    while (totalContentHeight > availableHeight && quoteFontSize > 18) {
      quoteFontSize -= 2;
      quoteLineHeight = Math.round(quoteFontSize * 1.45);
      ctx.font = `italic ${quoteFontSize}px "Noto Serif", Georgia, serif`;
      quoteLines = getWrappedLines(ctx, quoteText, maxTextWidth);
      quoteTextHeight = quoteLines.reduce(
        (acc, l) => acc + (l ? quoteLineHeight : quoteLineHeight * 0.5),
        0
      );
      totalContentHeight = refHeight + sanskritHeight + quoteMarkHeight + quoteTextHeight;
    }

    // Vertically center the content block in the canvas
    const verticalOffset = Math.max(0, Math.round((availableHeight - totalContentHeight) / 2));
    let currentY = topLimit + verticalOffset;

    // Render Scripture Reference
    if (refLines.length > 0) {
      ctx.font = `bold ${refFontSize}px "Noto Serif", Georgia, serif`;
      ctx.fillStyle = refColor;
      for (const line of refLines) {
        ctx.fillText(line, width / 2, currentY + refLineHeight / 2);
        currentY += refLineHeight;
      }
      currentY += 14;
    }

    // Render Sanskrit Shloka
    if (hasSanskrit && sanskritLines.length > 0) {
      ctx.font = `${sanskritFontSize}px "Noto Sans Devanagari", "Mangal", "Sanskrit Text", serif`;
      ctx.fillStyle = sanskritColor;
      for (const sLine of sanskritLines) {
        if (!sLine) {
          currentY += sanskritLineHeight * 0.5;
          continue;
        }
        ctx.fillText(sLine, width / 2, currentY + sanskritLineHeight / 2);
        currentY += sanskritLineHeight;
      }
      currentY += 6;

      // Small ornamental separator
      ctx.font = '16px serif';
      ctx.fillStyle = frameAccent;
      ctx.fillText('—  ❖  —', width / 2, currentY + 10);
      currentY += 32;
    }

    // Render Large Quote Mark
    ctx.font = 'bold 92px Georgia, serif';
    ctx.fillStyle = quoteMarkColor;
    ctx.globalAlpha = 0.85;
    ctx.fillText('“', width / 2, currentY + 28);
    ctx.globalAlpha = 1.0;
    currentY += quoteMarkHeight;

    // Render Selected Quote Text (Visually centered in middle of card)
    ctx.font = `italic ${quoteFontSize}px "Noto Serif", Georgia, serif`;
    ctx.fillStyle = textColor;
    for (const qLine of quoteLines) {
      if (!qLine) {
        currentY += quoteLineHeight * 0.5;
        continue;
      }
      ctx.fillText(qLine, width / 2, currentY + quoteLineHeight / 2);
      currentY += quoteLineHeight;
    }

    // 8. Footer Attribution & Watermark
    ctx.beginPath();
    ctx.moveTo(width / 2 - 140, footerY - 45);
    ctx.lineTo(width / 2 + 140, footerY - 45);
    ctx.strokeStyle = frameAccent;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'italic 20px "Noto Serif", Georgia, serif';
    ctx.fillStyle = refColor;
    ctx.fillText(author, width / 2, footerY - 15);

    ctx.font = '15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = footerColor;
    ctx.letterSpacing = '1px';
    ctx.fillText('Read & Contemplate on vedakosa.com', width / 2, footerY + 22);
    ctx.letterSpacing = '0px';
  }

  // Handle Download PNG
  async function handleDownload() {
    if (!canvasEl) return;
    try {
      isGenerating = true;
      const dataUrl = canvasEl.toDataURL('image/png');
      const a = document.createElement('a');
      const filename = `VedaKosa-${scriptureRef.replace(/[^a-zA-Z0-9.-]/g, '_')}.png`;
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Image downloaded successfully! 📥');
    } catch (e) {
      showToast('Download failed. Please try copying the image.');
    } finally {
      isGenerating = false;
    }
  }

  // Handle Native Share (WhatsApp, Instagram, etc.)
  async function handleShare() {
    if (!canvasEl) return;
    try {
      isGenerating = true;
      canvasEl.toBlob(async (blob) => {
        if (!blob) {
          handleDownload();
          return;
        }

        const file = new File([blob], `VedaKosa-${scriptureRef}.png`, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `${scriptureRef} • Vedic Quote`,
              text: `"${quoteText.slice(0, 100)}..." — ${scriptureRef}`
            });
            showToast('Shared successfully! ✨');
            return;
          } catch (shareErr: any) {
            if (shareErr.name === 'AbortError') return;
          }
        }

        // Fallback: copy image or download
        await handleCopyImage();
      }, 'image/png');
    } catch (e) {
      handleDownload();
    } finally {
      isGenerating = false;
    }
  }

  // Copy Image directly to Clipboard
  async function handleCopyImage() {
    if (!canvasEl) return;
    try {
      canvasEl.toBlob(async (blob) => {
        if (!blob) return;
        try {
          if (navigator.clipboard && (window as any).ClipboardItem) {
            await navigator.clipboard.write([
              new (window as any).ClipboardItem({ 'image/png': blob })
            ]);
            showToast('Image copied to clipboard! (Paste anywhere) 📋');
          } else {
            handleDownload();
          }
        } catch (e) {
          handleDownload();
        }
      });
    } catch (e) {
      handleDownload();
    }
  }

  onMount(() => {
    const handleGlobalOpen = (e: any) => {
      const detail = e?.detail || {};
      open({
        ref: detail.ref,
        sanskrit: detail.sanskrit || detail.devanagari,
        quote: detail.quote || detail.translation || detail.text,
        author: detail.author || (detail.bookTitle ? `${detail.bookTitle} • Śrīla Prabhupāda` : undefined)
      });
    };

    window.addEventListener('open-quote-card', handleGlobalOpen);

    return () => {
      window.removeEventListener('open-quote-card', handleGlobalOpen);
    };
  });
</script>

<!-- Quote Card Modal Overlay (Portaled to body) -->
{#if isOpen}
  <div
    use:portal
    class="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-stone-950/80 backdrop-blur-md animate-in fade-in duration-150 overflow-y-auto"
    role="dialog"
    aria-modal="true"
    aria-label="Create Quote Image Card"
    tabindex="-1"
    on:click={(e) => { if (e.target === e.currentTarget) close(); }}
  >
    <div
      class="bg-white dark:bg-[#181614] rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 w-full max-w-2xl my-auto flex flex-col overflow-hidden max-h-[92vh] animate-in zoom-in-95 duration-150"
    >
      <!-- Modal Header -->
      <div class="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/50 dark:bg-stone-900/40">
        <div class="flex items-center gap-2">
          <span class="text-lg">🖼️</span>
          <div>
            <h2 class="text-sm font-serif font-bold text-stone-900 dark:text-stone-100">
              Create Social Quote Card
            </h2>
            <p class="text-[11px] text-stone-500 dark:text-stone-400 font-sans">
              Share beautiful quotes on WhatsApp Status, Instagram, or Twitter
            </p>
          </div>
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

      <!-- Controls & Preview Body -->
      <div class="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 font-sans text-xs">
        <!-- Settings Bar: Themes & Ratio -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
          <!-- Theme Picker -->
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-stone-500 dark:text-stone-400 font-medium mr-1">Theme:</span>
            {#each themes as t}
              <button
                type="button"
                on:click={() => { currentTheme = t.id as ThemeType; renderCanvas(); }}
                class={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1 border ${
                  currentTheme === t.id
                    ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border-amber-500 shadow-2xs font-semibold'
                    : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:border-stone-400'
                }`}
              >
                <span>{t.name}</span>
              </button>
            {/each}
          </div>

          <!-- Format / Ratio Toggle -->
          <div class="flex items-center gap-1 bg-stone-100 dark:bg-stone-800/80 p-0.5 rounded-lg">
            <button
              type="button"
              on:click={() => { currentRatio = 'square'; renderCanvas(); }}
              class={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                currentRatio === 'square'
                  ? 'bg-white dark:bg-[#181614] text-stone-900 dark:text-stone-100 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Square (1:1)
            </button>
            <button
              type="button"
              on:click={() => { currentRatio = 'story'; renderCanvas(); }}
              class={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                currentRatio === 'story'
                  ? 'bg-white dark:bg-[#181614] text-stone-900 dark:text-stone-100 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Status (9:16)
            </button>
          </div>
        </div>

        <!-- Optional Sanskrit toggle -->
        {#if sanskritText && sanskritText.trim().length > 0}
          <div class="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-900/40 px-3 py-2 rounded-xl">
            <span>Include Sanskrit Shloka</span>
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                bind:checked={showSanskrit}
                on:change={renderCanvas}
                class="sr-only peer"
              />
              <div class="w-8 h-4 bg-stone-300 peer-focus:outline-none rounded-full peer dark:bg-stone-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all dark:border-stone-600 peer-checked:bg-amber-600"></div>
            </label>
          </div>
        {/if}

        <!-- Live Canvas Preview Container -->
        <div class="flex items-center justify-center bg-stone-900/5 dark:bg-black/30 p-2 sm:p-4 rounded-xl border border-stone-200/50 dark:border-stone-800/50">
          <canvas
            bind:this={canvasEl}
            class="max-h-[46vh] sm:max-h-[50vh] w-auto max-w-full rounded-lg shadow-xl border border-stone-200/40 dark:border-stone-800/40"
          ></canvas>
        </div>

        <!-- Editable Quote Textarea (In case user wants to trim or customize) -->
        <div class="space-y-1">
          <label for="quote-text-input" class="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Quote Text (Edit freely)
          </label>
          <textarea
            id="quote-text-input"
            bind:value={quoteText}
            on:input={renderCanvas}
            rows="2"
            class="w-full text-xs p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-transparent text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500 font-serif leading-relaxed"
          ></textarea>
        </div>
      </div>

      <!-- Modal Footer Action Buttons -->
      <div class="px-4 py-3 sm:px-5 sm:py-3.5 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-50/50 dark:bg-stone-900/40 font-sans">
        <span class="text-[11px] text-stone-400">High-res PNG • Ready for Instagram & WhatsApp</span>

        <div class="flex items-center gap-2">
          <!-- Copy Image Button -->
          <button
            type="button"
            on:click={handleCopyImage}
            class="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-medium transition cursor-pointer flex items-center gap-1.5"
            title="Copy image to clipboard"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            </svg>
            <span>Copy Image</span>
          </button>

          <!-- Download Button -->
          <button
            type="button"
            on:click={handleDownload}
            class="px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="Download PNG to device"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>Download PNG</span>
          </button>

          <!-- Share Button (Native Mobile Share) -->
          <button
            type="button"
            on:click={handleShare}
            class="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="Share directly to WhatsApp, Status, etc."
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<!-- Toast feedback -->
{#if copiedToast}
  <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-[130] bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 text-xs px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 border border-amber-400 font-sans font-medium pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-150">
    <span>{toastMessage}</span>
  </div>
{/if}
