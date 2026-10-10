<script lang="ts">
  import { onMount, onDestroy } from 'svelte';

  export interface AudioMarker {
    index: number;
    startMs: number;
    endMs: number;
    targetRef?: string;
  }

  export let audioUrl: string = '';
  export let title: string = 'Recitation';
  export let markers: AudioMarker[] = [];
  export let devanagari: string = '';
  export let iast: string = '';
  export let padas: Array<{ id: string; deva: string; iast?: string }> = [];

  let audio: HTMLAudioElement | null = null;
  let isPlaying: boolean = false;
  let isSpeechActive: boolean = false;
  let currentTimeMs: number = 0;
  let activeMarkerIndex: number = -1;
  let audioMode: 'audio' | 'tts' = 'audio';
  let cachedVoices: SpeechSynthesisVoice[] = [];

  function refreshVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        cachedVoices = list;
      }
    }
  }

  function resolveVoice(): { voice: SpeechSynthesisVoice | null; isIndic: boolean } {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return { voice: null, isIndic: false };
    }
    const list = cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
    if (!list || list.length === 0) {
      return { voice: null, isIndic: false };
    }

    // 1. Prioritize exact Sanskrit voice (sa-IN)
    const sa = list.find((v) => v.lang.toLowerCase().startsWith('sa'));
    if (sa) return { voice: sa, isIndic: true };

    // 2. Hindi voice (native Devanagari phonetics)
    const hi = list.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hi) return { voice: hi, isIndic: true };

    // 3. Any Indian regional voice
    const ind = list.find((v) => {
      const l = v.lang.toLowerCase();
      return l.includes('-in') || l.includes('_in');
    });
    if (ind) return { voice: ind, isIndic: true };

    // 4. Default system voice (English or default OS voice)
    const def = list.find((v) => v.default) || list.find((v) => v.lang.startsWith('en')) || list[0];
    return { voice: def, isIndic: false };
  }

  function normalizePhonetics(str: string): string {
    return str
      .replace(/ṛ/g, 'ri')
      .replace(/ṝ/g, 'ree')
      .replace(/ḷ/g, 'li')
      .replace(/[śṣ]/g, 'sh')
      .replace(/ā/g, 'aa')
      .replace(/ī/g, 'ee')
      .replace(/ū/g, 'oo')
      .replace(/[ṁṃ]/g, 'm')
      .replace(/ḥ/g, 'h')
      .replace(/[ñṅṇ]/g, 'n')
      .replace(/ṭ/g, 't')
      .replace(/ḍ/g, 'd')
      .replace(/[॥।\d*\/\\;:]/g, ' ')
      .replace(/[-_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getPadaText(pada: { id: string; deva: string; iast?: string }, isIndic: boolean): string {
    if (isIndic) {
      return (pada.deva || devanagari).replace(/[।॥\d]/g, '').trim();
    }
    const source = pada.iast || pada.deva || iast || devanagari;
    return normalizePhonetics(source);
  }

  function stopAll() {
    isPlaying = false;
    isSpeechActive = false;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (e) {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    activeMarkerIndex = -1;
    highlightMarker(-1);
  }

  function speakSanskritVerse(startIndex: number = 0) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    if (!padas || padas.length === 0 || startIndex >= padas.length) return;

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }

    isPlaying = true;
    isSpeechActive = true;
    audioMode = 'tts';

    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    // 60ms delay ensures Chromium flushes any pending abort events from cancel()
    setTimeout(() => {
      if (!isPlaying || !isSpeechActive) return;
      speakPada(startIndex);
    }, 60);
  }

  function speakPada(index: number) {
    if (!isPlaying || !isSpeechActive || index >= padas.length) {
      stopAll();
      return;
    }

    highlightMarker(index);

    const { voice, isIndic } = resolveVoice();
    const text = getPadaText(padas[index], isIndic);
    if (!text) {
      speakPada(index + 1);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = typeof navigator !== 'undefined' ? (navigator.language || 'en-US') : 'en-US';
    }

    // Smooth classical chanting tempo
    utterance.rate = isIndic ? 0.82 : 0.88;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      if (!isPlaying || !isSpeechActive) return;
      // Traditional caesura pause: 350ms for quarter, 550ms for half
      const pauseMs = index % 2 === 1 ? 550 : 350;
      setTimeout(() => {
        if (isPlaying && isSpeechActive) {
          speakPada(index + 1);
        }
      }, pauseMs);
    };

    utterance.onerror = (err: SpeechSynthesisErrorEvent) => {
      // User or script intentionally interrupted/cancelled; do not log or loop
      if (err.error === 'canceled' || err.error === 'interrupted') {
        return;
      }
      console.info(`SpeechSynthesis ended on pada ${index} [status: ${err.error}].`);
      stopAll();
    };

    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  }

  function toggle() {
    if (isPlaying) {
      stopAll();
    } else {
      if (audio && audioUrl) {
        audioMode = 'audio';
        audio
          .play()
          .then(() => {
            isPlaying = true;
            isSpeechActive = false;
            setupMediaSession();
          })
          .catch((e) => {
            console.info('Audio play error, falling back to speech synthesis:', e);
            speakSanskritVerse(0);
          });
      } else {
        speakSanskritVerse(0);
      }
    }
  }

  function handleTimeUpdate() {
    if (!audio || !isPlaying || isSpeechActive) return;
    currentTimeMs = audio.currentTime * 1000;

    const matched = markers.findIndex(
      (m) => currentTimeMs >= m.startMs && currentTimeMs <= m.endMs
    );

    if (matched !== activeMarkerIndex) {
      activeMarkerIndex = matched;
      highlightMarker(activeMarkerIndex);
    }
  }

  function highlightMarker(index: number) {
    if (typeof document === 'undefined') return;

    document.querySelectorAll('.audio-synced-active').forEach((el) => {
      el.classList.remove('audio-synced-active', 'bg-amber-200/80', 'text-amber-950', 'rounded', 'px-1', 'shadow-2xs');
    });

    const targetRef = markers[index]?.targetRef || padas[index]?.id || `pada-${String.fromCharCode(97 + index)}`;

    if (index >= 0 && targetRef) {
      const target =
        document.getElementById(targetRef) ||
        document.querySelector(`[data-pada="${targetRef}"]`);
      if (target) {
        target.classList.add('audio-synced-active', 'bg-amber-200/80', 'text-amber-950', 'rounded', 'px-2', 'py-0.5', 'shadow-2xs');
      }
    }
  }

  function setupMediaSession() {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title,
        artist: 'Vedic Recitation',
        album: 'Vedic Literature Platform'
      });

      navigator.mediaSession.setActionHandler('play', () => {
        if (!isPlaying) toggle();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (isPlaying) toggle();
      });
    }
  }

  onMount(() => {
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        refreshVoices();
      };
    }

    if (audioUrl) {
      audio = new Audio(audioUrl);
      audio.preload = 'none';

      audio.addEventListener('play', () => {
        isPlaying = true;
        isSpeechActive = false;
        setupMediaSession();
      });
      audio.addEventListener('pause', () => {
        if (!isSpeechActive) isPlaying = false;
      });
      audio.addEventListener('ended', () => {
        stopAll();
      });
      audio.addEventListener('timeupdate', handleTimeUpdate);
    }

    let handlePadaClick: ((e: MouseEvent) => void) | null = null;
    if (typeof document !== 'undefined') {
      handlePadaClick = (e: MouseEvent) => {
        const target = (e.target as HTMLElement)?.closest('[data-pada]');
        if (!target) return;
        const padaId = target.getAttribute('data-pada');
        const foundIdx = padas.findIndex((p) => p.id === padaId);
        if (foundIdx !== -1) {
          if (audio && audioUrl && markers && markers[foundIdx]) {
            audio.currentTime = (markers[foundIdx].startMs || 0) / 1000;
            audio
              .play()
              .then(() => {
                isPlaying = true;
                isSpeechActive = false;
              })
              .catch(() => {
                speakSanskritVerse(foundIdx);
              });
          } else {
            speakSanskritVerse(foundIdx);
          }
        }
      };
      document.addEventListener('click', handlePadaClick);
    }

    return () => {
      if (handlePadaClick && typeof document !== 'undefined') {
        document.removeEventListener('click', handlePadaClick);
      }
    };
  });

  onDestroy(() => {
    stopAll();
    if (audio) {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio = null;
    }
  });
</script>

<div class="inline-flex items-center gap-2">
  <button
    on:click={toggle}
    class="w-8 h-8 flex items-center justify-center rounded-full bg-amber-600 text-white hover:bg-amber-700 active:scale-95 transition shadow-sm"
    aria-label={isPlaying ? 'Pause recitation' : 'Listen to Sanskrit recitation'}
    title={isPlaying ? 'Pause recitation' : 'Listen to Sanskrit recitation'}
  >
    {#if isPlaying}
      <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
      </svg>
    {:else}
      <svg class="w-3.5 h-3.5 fill-current ml-0.5" viewBox="0 0 24 24">
        <path d="M8 5v14l11-7z" />
      </svg>
    {/if}
  </button>
  <span class="text-xs font-sans text-stone-600 hidden sm:inline">
    {#if isPlaying}
      <span class="inline-flex items-center gap-1.5 text-amber-900 font-medium">
        <span class="relative flex h-2 w-2">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
        </span>
        Reciting...
      </span>
    {:else}
      Listen
    {/if}
  </span>
</div>
