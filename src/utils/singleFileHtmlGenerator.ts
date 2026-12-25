import { DEFAULT_ROUTINE_CSV_URL } from '../types/routine';

export function generateSingleFileHtml(csvUrl?: string): string {
  const endpointUrl = (csvUrl ?? DEFAULT_ROUTINE_CSV_URL).trim();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>MSE '24 — Academic Routine</title>
  <meta name="description" content="MSE 2K24 / Batch '24 — Dept. of Materials Science and Engineering, KUET. Clean editorial academic routine with live Google Sheets sync." />

  <!-- Tailwind CSS via CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
            serif: ['Newsreader', 'Georgia', 'serif'],
          },
        },
      },
    };
  </script>

  <!-- Google Fonts: Newsreader & Inter -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap" rel="stylesheet" />

  <style>
    :root {
      --canvas: #F6EFE8;
      --tray: #EDE0D4;
      --surface: #FFFDFB;
      --surface-hover: #FAF3EC;
      --text: #161514;
      --text-muted: #78716C;
      --text-subtle: #A8A29E;
      --divider: rgba(0, 0, 0, 0.06);
      --border-card: transparent;
      --border-tray: transparent;
      --crimson: #B4432C;
      --crimson-ink: #FFFFFF;
      --radius-md: 0.5rem;
      --radius-lg: 0.75rem;
      --radius-xl: 1.0625rem;
      --radius-3xl: 1.875rem;
      --se-tray-radius: calc(var(--radius-xl) + 0.5rem);
    }

    html.dark {
      color-scheme: dark;
      --canvas: #161514;
      --tray: #100F0E;
      --surface: #252321;
      --surface-hover: #302E2B;
      --text: #F5F5F4;
      --text-muted: #A8A29E;
      --text-subtle: #78716C;
      --divider: rgba(255, 255, 255, 0.075);
      --border-card: transparent;
      --border-tray: transparent;
      --crimson: #E07862;
      --crimson-ink: #100F0E;
    }

    @supports (corner-shape: superellipse(1.322)) {
      :root {
        --radius-md: 0.5625rem;
        --radius-lg: 0.875rem;
        --radius-xl: 1.25rem;
        --radius-3xl: 2.125rem;
        --se-tray-radius: calc(var(--radius-xl) + 0.5rem);
      }

      [class*="rounded-"]:not([class*="rounded-full"]):not([class*="rounded-none"]) {
        corner-shape: superellipse(1.322);
      }
    }

    * {
      box-sizing: border-box;
    }

    html {
      font-size: 18px;
      background-color: var(--canvas);
      overflow-x: clip;
      scrollbar-width: none;
      -ms-overflow-style: none;
    }

    body {
      margin: 0;
      min-height: 100dvh;
      background-color: var(--canvas);
      color: var(--text);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-feature-settings: 'cv02', 'cv03', 'cv04', 'cv11';
      text-rendering: optimizeLegibility;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      overflow-x: clip;
      scrollbar-width: none;
      -ms-overflow-style: none;
      transition: background-color 200ms ease, color 200ms ease;
    }

    html::-webkit-scrollbar,
    body::-webkit-scrollbar,
    .no-scrollbar::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
    }

    .no-scrollbar {
      scrollbar-width: none;
      -ms-overflow-style: none;
    }

    .font-serif-display {
      font-family: 'Newsreader', Georgia, serif;
      font-optical-sizing: auto;
    }

    .timeline-touch-track {
      touch-action: pan-x pan-y;
      overscroll-behavior-x: contain;
      -webkit-overflow-scrolling: touch;
    }

    .tray-surface {
      background-color: var(--tray);
      border: 0;
      box-shadow: inset 0 2px 10px rgba(24, 23, 22, 0.03), inset 0 6px 24px rgba(24, 23, 22, 0.025);
    }

    html.dark .tray-surface {
      border-width: 0;
      box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.22), inset 0 8px 28px rgba(0, 0, 0, 0.18), inset 0 -1px 0 rgba(255, 255, 255, 0.025);
    }

    .hero-surface {
      background-color: var(--surface);
      border: 0;
      box-shadow: 0 2px 6px rgba(28, 25, 23, 0.03), 0 10px 26px -6px rgba(28, 25, 23, 0.075), 0 24px 48px -14px rgba(28, 25, 23, 0.07);
      transition: background-color 200ms ease, border-color 200ms ease, box-shadow 200ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .hero-surface-interactive:hover {
      background-color: var(--surface-hover);
      box-shadow: 0 4px 10px rgba(28, 25, 23, 0.04), 0 14px 32px -6px rgba(28, 25, 23, 0.095), 0 28px 56px -14px rgba(28, 25, 23, 0.09);
      transform: translateY(-1.5px);
    }

    html.dark .hero-surface {
      border-width: 0;
      border-color: transparent;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28), 0 14px 34px -8px rgba(0, 0, 0, 0.44), 0 28px 56px -16px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.075);
    }

    html.dark .hero-surface-interactive:hover {
      background-color: #302E2B;
      border-width: 0;
      border-color: transparent;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.34), 0 18px 40px -8px rgba(0, 0, 0, 0.5), 0 32px 64px -16px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.095);
    }

    .secondary-surface {
      background-color: var(--surface);
      border: 0;
      box-shadow: 0 1px 3px rgba(42, 26, 20, 0.02), 0 4px 14px -4px rgba(42, 26, 20, 0.036), 0 12px 26px -10px rgba(42, 26, 20, 0.026);
    }

    html.dark .secondary-surface {
      background-color: #252321;
      border-width: 0;
      border-color: transparent;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18), 0 6px 18px -6px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.045);
    }

    .pill-surface {
      background-color: var(--surface);
      border: 0;
      box-shadow: 0 1px 2px rgba(42, 26, 20, 0.02), 0 3px 10px -2px rgba(42, 26, 20, 0.032), 0 8px 20px -6px rgba(42, 26, 20, 0.022);
    }

    html.dark .pill-surface {
      background-color: #282624;
      border-width: 0;
      border-color: transparent;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.16), 0 5px 14px -4px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }

    .tile-surface {
      background-color: var(--surface);
      border: 0;
      box-shadow: none;
      transition: background-color 180ms ease, border-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .tile-surface:hover {
      background-color: var(--surface-hover);
    }

    html.dark .tile-surface {
      border-width: 0;
      border-color: transparent;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
    }

    html.dark .tile-surface:hover {
      background-color: var(--surface-hover);
      border-width: 0;
      border-color: transparent;
    }

    .day-today-surface {
      background-color: #1C1917;
      color: #FFFFFF;
      box-shadow: 0 2px 6px rgba(42, 26, 20, 0.1), 0 6px 16px -4px rgba(42, 26, 20, 0.12);
    }

    html.dark .day-today-surface {
      background-color: #F5F5F4;
      color: #1C1917;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28), 0 6px 16px -4px rgba(0, 0, 0, 0.28);
    }

    .modal-sheet-surface {
      background-color: var(--surface);
      border: 0;
      box-shadow: 0 -6px 22px -4px rgba(42, 26, 20, 0.07), 0 -20px 52px -10px rgba(42, 26, 20, 0.14);
    }

    @media (min-width: 640px) {
      .modal-sheet-surface {
        box-shadow: 0 4px 14px rgba(42, 26, 20, 0.045), 0 16px 40px -8px rgba(42, 26, 20, 0.12), 0 32px 72px -16px rgba(42, 26, 20, 0.16);
      }
    }

    html.dark .modal-sheet-surface {
      background-color: #282624;
      border-width: 0;
      border-color: transparent;
      box-shadow: 0 -8px 26px -4px rgba(0, 0, 0, 0.42), 0 -24px 60px -10px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    @media (min-width: 640px) {
      html.dark .modal-sheet-surface {
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.36), 0 20px 48px -10px rgba(0, 0, 0, 0.62), 0 36px 80px -16px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
    }

    .divider-line {
      border-color: var(--divider);
    }

    @keyframes modalBackdropIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes modalSheetIn {
      from { opacity: 0; transform: translateY(var(--modal-enter-y, 18px)) scale(var(--modal-enter-scale, 0.96)); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .modal-backdrop-open {
      animation: modalBackdropIn var(--modal-open-ms, 220ms) cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    .modal-sheet-open {
      animation: modalSheetIn var(--modal-open-ms, 280ms) cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes spinSoft {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .spin-soft {
      animation: spinSoft 850ms linear infinite;
    }

    .edge-fade-left {
      background: linear-gradient(to right, var(--tray) 0%, transparent 100%);
    }

    .edge-fade-right {
      background: linear-gradient(to left, var(--tray) 0%, transparent 100%);
    }
  </style>
</head>
<body class="antialiased selection:bg-stone-200 selection:text-stone-900 dark:selection:bg-stone-800 dark:selection:text-stone-100">

  <!-- Header -->
  <header class="relative z-20 select-none w-full">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-0 flex flex-col">
      <div class="flex items-center justify-between gap-3">
        <!-- MSE '24 Emblem -->
        <div
          aria-label="MSE '24 Routine"
          class="w-11 h-11 rounded-full flex items-center justify-center shrink-0 bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="120 95 348 395" fill="currentColor" class="w-5 h-5" aria-hidden="true">
            <path d="M416.47,447.53h-52.76s-.04,28.55-.04,28.55h-93.55s.06-11.47.06-11.47c.08-16.73,7.53-31.72,17.57-44.75l20.86-27.08c11.2-14.53,18.4-29.96,18.15-48.62-.11-8.21-1.64-15.21-9.33-15.43-2.94-.08-5.34,1.2-7.16,3.84-1.08,2.78-2.15,5.99-2.16,9.17l-.06,25.14h-37.85c-1.19-15.79-.52-32.7,4.95-47.86,4.16-10.88,12.59-18.79,23.98-21.83,11.37-3.03,23.44-3.17,34.85-.2,11.25,2.93,20.13,10.09,25.42,20.26,3.79,7.28,5.02,14.88,5.44,23.07,1.09,20.99-5.35,40.83-18.22,57.3l-20,25.58c-4.66,5.96-8.78,11.93-12.05,18.8h48.4s.15-23.02.15-23.02l34.03-123.48,56.14.02v121.86s9.68.06,9.68.06l.03,30.04-9.71.14-.02,28.56h-36.79s0-28.63,0-28.63ZM416.49,417.45l-.14-89.74-21.14,89.63,21.29.11Z" />
            <g>
              <g>
                <path d="M310.89,286.01c-10.49-3.06-17.95-10-21.81-19.95-2.69-6.94-4.35-14.19-4.41-21.8l-.18-24.59h35.65s0,23.7,0,23.7c0,3.02.72,5.96,1.71,8.68,1.58,2.5,4.01,3.43,6.86,3.53,4.27.16,7.68-2.49,8.21-6.87,1.39-11.5-.44-23.87-8.77-32.23l-14.36-14.4-15.08-14.64c-10.67-11.2-15.52-25.92-14.08-41.26.67-7.12,1.8-13.77,4.8-20.29,4.37-9.48,12.21-16.26,22.48-18.97,11.39-3.01,23.58-2.51,34.75,1.2,8.33,2.77,14.58,8.51,18.53,16.15,2.83,5.94,4.65,11.98,5.55,18.53l1.12,15.7h-36.76s-.04-12.63-.04-12.63c-.01-4.49-3.22-7.89-7.87-7.57-4.8-.35-8.24,3.22-8.18,8.19.07,5.55,2.37,11.03,6.55,15.08l19.93,19.32,13.93,14.43c7.01,8.26,11.66,17.95,12.94,28.85s.7,21.69-1.59,32.43c-1.18,5.53-3.09,10.49-5.78,15.44-4.12,7.59-11.11,12.92-19.66,14.99-11.33,2.74-23.07,2.29-34.46-1.03Z" />
                <polygon points="449.56 210.63 415.53 210.64 415.5 251.88 453.29 251.96 453.28 287.16 378.76 287.08 378.76 106.71 450.98 106.68 450.98 141.58 415.49 141.6 415.54 176.66 449.54 176.67 449.56 210.63" />
              </g>
              <g>
                <polygon points="245.5 287.16 245.43 157.88 224.79 287.13 192.4 287.16 170.63 158.82 170.5 287.17 137.9 287.14 137.89 106.72 192.79 106.67 207.98 216.06 223.02 106.69 278.46 106.7 278.46 287.15 245.5 287.16" />
                <polygon points="173.67 319.82 173.74 350.43 135.45 350.43 135.45 320.68 145.92 295.61 167.49 295.6 160.76 319.79 173.67 319.82" />
              </g>
            </g>
          </svg>
        </div>

        <!-- Grouped Refresh + Theme Pill -->
        <div role="group" aria-label="Schedule sync and appearance controls" class="pill-surface h-11 inline-flex items-center rounded-full overflow-hidden shrink-0 select-none">
          <button
            id="btn-refresh"
            type="button"
            onclick="fetchAndSync()"
            title="Refresh routine schedule"
            aria-label="Refresh routine schedule"
            class="h-full w-[46px] inline-flex items-center justify-center text-stone-700 hover:text-stone-900 hover:bg-[#FAF3EC] dark:text-stone-300 dark:hover:text-stone-100 dark:hover:bg-[#302E2B] transition-colors cursor-pointer disabled:opacity-50"
          >
            <svg id="refresh-icon" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>

          <span aria-hidden="true" class="w-px h-5 bg-stone-900/[0.085] dark:bg-white/[0.11] shrink-0"></span>

          <button
            id="btn-theme"
            type="button"
            onclick="toggleTheme()"
            title="Switch light or dark theme"
            aria-label="Toggle color theme"
            class="h-full w-[46px] inline-flex items-center justify-center text-stone-700 hover:text-stone-900 hover:bg-[#FAF3EC] dark:text-stone-300 dark:hover:text-stone-100 dark:hover:bg-[#302E2B] transition-colors cursor-pointer"
          >
            <svg id="icon-moon" class="w-4 h-4 dark:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
            <svg id="icon-sun" class="w-4 h-4 hidden dark:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-17.07 7.07 1.41-1.41m11.32-11.32 1.41-1.41" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Editorial Serif Masthead -->
      <h1 id="masthead" class="font-serif-display mt-6 mb-0 text-[2.25rem] sm:text-[2.35rem] font-semibold tracking-[-0.02em] leading-[1.06] text-stone-900 dark:text-stone-100">
        Your routine,<br />clarified<span class="text-[#B4432C] dark:text-[#E07862]">.</span>
      </h1>
    </div>
  </header>

  <main class="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-0 pb-10 flex flex-col">
    <!-- At-a-Glance Upcoming Section -->
    <section class="mt-2 mb-6 select-none">
      <div class="flex items-end justify-between gap-2 mb-3 px-1">
        <h2 class="font-serif-display text-[1.1875rem] font-semibold tracking-[-0.015em] leading-snug text-stone-900 dark:text-stone-100">
          Upcoming Classes
        </h2>
        <span id="sync-note" class="text-[12px] font-medium text-stone-400 dark:text-stone-500 tabular-nums"></span>
      </div>

      <div id="hero-card-container"></div>
      <div id="secondary-card-container" class="pt-2.5 sm:pt-3"></div>
    </section>

    <!-- Weekly Routine Section -->
    <section>
      <div class="flex flex-col mb-3 px-1">
        <h2 class="font-serif-display text-[1.1875rem] font-semibold tracking-[-0.015em] leading-tight text-stone-900 dark:text-stone-100">
          Weekly Routine
        </h2>
        <p id="routine-subtitle" class="mt-1.5 mb-3 text-sm leading-5 font-normal text-stone-500 dark:text-stone-400">
          Dept. of Materials Science &amp; Engineering, KUET
        </p>

        <div class="-ml-1 flex items-center gap-2 flex-nowrap self-start">
          <!-- Group Filter Segmented Control -->
          <div role="tablist" aria-label="Filter schedule by lab group" class="tray-surface h-10 inline-flex items-center p-1 rounded-full shrink-0">
            <button type="button" role="tab" data-group="All" onclick="setGroupFilter('All')" class="group-tab h-full px-4 text-xs font-medium rounded-full transition-colors cursor-pointer select-none whitespace-nowrap"></button>
            <button type="button" role="tab" data-group="Group A" onclick="setGroupFilter('Group A')" class="group-tab h-full px-4 text-xs font-medium rounded-full transition-colors cursor-pointer select-none whitespace-nowrap"></button>
            <button type="button" role="tab" data-group="Group B" onclick="setGroupFilter('Group B')" class="group-tab h-full px-4 text-xs font-medium rounded-full transition-colors cursor-pointer select-none whitespace-nowrap"></button>
          </div>

          <!-- Jump to Now / Next -->
          <button
            id="btn-jump-now"
            type="button"
            onclick="scrollToNowOrNext()"
            class="pill-surface h-10 px-4 text-xs font-semibold rounded-full inline-flex items-center justify-center gap-1.5 text-stone-900 dark:text-stone-100 hover:bg-[#FAF3EC] dark:hover:bg-[#302E2B] transition-colors cursor-pointer select-none shrink-0 whitespace-nowrap"
          >
            <svg class="w-3.5 h-3.5 text-[#B4432C] dark:text-[#E07862]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span id="jump-label">Now</span>
          </button>
        </div>
      </div>

      <!-- Recessed Routine Matrix Tray -->
      <div class="tray-surface relative rounded-[var(--se-tray-radius)] overflow-hidden flex items-stretch select-none">
        <!-- Inset header hairline -->
        <div aria-hidden="true" class="pointer-events-none absolute top-11 left-5 right-5 h-px z-[25]" style="background-color: var(--divider);"></div>

        <!-- Static Day Rail -->
        <div class="relative w-[108px] shrink-0 flex flex-col z-20" style="background-color: var(--tray);">
          <div aria-hidden="true" class="edge-fade-left pointer-events-none absolute top-0 bottom-0 left-full w-6"></div>
          <div class="h-11 flex items-center justify-center text-xs font-bold tracking-tight leading-none text-stone-900 dark:text-stone-100">
            Day
          </div>
          <div id="day-column" class="flex flex-col"></div>
        </div>

        <!-- Scrollable Timeline Track -->
        <div class="relative flex-1 min-w-0 overflow-hidden">
          <div aria-hidden="true" class="edge-fade-right pointer-events-none absolute top-0 bottom-0 right-0 w-6 z-20"></div>
          <div id="timeline-scroller" class="overflow-x-auto no-scrollbar timeline-touch-track" style="background-color: var(--tray);">
            <div id="timeline-canvas" class="relative flex flex-col" style="min-width: 1140px;">
              <!-- Vertical Period Gridlines -->
              <div id="period-gridlines" aria-hidden="true" class="absolute top-12 bottom-3 left-6 right-6 pointer-events-none z-0"></div>

              <!-- Time Axis Header -->
              <div class="relative z-10 h-11 px-6 flex items-center">
                <div id="time-axis" class="relative w-full h-full flex items-center"></div>
              </div>

              <!-- Day Tracks -->
              <div id="tracks-container" class="flex flex-col"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- Minimal Read-Only Bottom Sheet Modal -->
  <div id="event-modal" class="fixed inset-0 z-50 hidden items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="modal-subject" onclick="closeModal()">
    <div id="modal-backdrop" class="fixed inset-0 bg-black/45 backdrop-blur-[6px]"></div>
    <div id="modal-sheet" class="modal-sheet-surface relative z-10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto no-scrollbar text-stone-900 dark:text-stone-100" onclick="event.stopPropagation()">
      <!-- Grab Indicator -->
      <div class="flex justify-center -mt-1 mb-3">
        <button type="button" onclick="closeModal()" aria-label="Close modal" class="py-1 px-4 cursor-pointer">
          <span class="block w-12 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700"></span>
        </button>
      </div>

      <!-- Eyebrow Strip -->
      <div class="pb-4 mb-4 border-b divider-line">
        <div id="modal-eyebrow" class="text-[12px] font-semibold uppercase tracking-wider leading-snug text-stone-500 dark:text-stone-400"></div>
      </div>

      <!-- Subject Title -->
      <h2 id="modal-subject" class="text-lg sm:text-xl font-bold tracking-tight leading-snug mb-4"></h2>

      <!-- Borderless Metadata Rows -->
      <div class="flex flex-col divide-y divider-line">
        <div id="modal-syllabus-row" class="hidden py-3 first:pt-0">
          <div id="modal-syllabus-label" class="text-[12px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Syllabus</div>
          <div id="modal-syllabus-body" class="text-sm font-medium mt-2 leading-relaxed space-y-2"></div>
        </div>

        <div class="py-3 first:pt-0 last:pb-0 grid grid-cols-2 gap-4">
          <div class="min-w-0">
            <div class="text-[12px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Time</div>
            <div id="modal-time" class="text-sm font-semibold mt-2 tabular-nums"></div>
          </div>
          <div class="min-w-0">
            <div class="text-[12px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Room</div>
            <div id="modal-room" class="text-sm font-semibold mt-2 tabular-nums"></div>
          </div>
        </div>

        <div id="modal-faculty-row" class="py-3 last:pb-0">
          <div class="text-[12px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Faculty</div>
          <div id="modal-faculty" class="text-sm font-semibold mt-2 space-y-1.5"></div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const DEFAULT_CSV_URL = ${JSON.stringify(endpointUrl)};
    const CACHE_KEY = 'mse24_standalone_events_v1';
    const THEME_KEY = 'mse24_standalone_theme';
    const GROUP_KEY = 'mse24_standalone_group';

    const DAY_START_MINUTES = 480; // 08:00 AM
    const DEFAULT_DAY_END_MINUTES = 1020; // 05:00 PM
    const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
    const ACADEMIC_PERIODS = ['08:00', '08:50', '09:40', '10:40', '11:30', '12:20', '13:10', '14:30', '15:20', '16:10', '17:00'];

    const BASELINE_EVENTS = [
      { day: 'Sunday', startTime: '10:40', endTime: '11:30', subject: 'Math 2127: Mathematics-III', teacher: 'AH (S.M. Arif Hossen)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Sunday', startTime: '11:30', endTime: '12:20', subject: 'Hum 2127: Sociology and Financial Accounting', teacher: 'RA/FA (Dr. S.M. Rabiul Alam / Farhana Afroj)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Sunday', startTime: '12:20', endTime: '13:10', subject: 'MSE 2103: Thermodynamics of Materials', teacher: 'MH/ARH (Md Mehidi Hasan / Arman Hossain)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Sunday', startTime: '14:30', endTime: '16:10', subject: 'MSE 2108: Materials Thermodynamics Laboratory', teacher: 'ARH & NMN (Arman Hossain & Nadim Mahmood Nayeem)', room: 'MSE 311 - Level 3', type: 'Lab-A', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Monday', startTime: '08:50', endTime: '09:40', subject: 'Phy 2111: Solid State Physics', teacher: 'MC (Dr. Marie Curie)', room: 'Physics Gallery 01', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Monday', startTime: '09:40', endTime: '10:40', subject: 'ME 2127: Mechanics of Materials', teacher: 'MSM (Dr. Mohammad Sultan Mahmud)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Monday', startTime: '11:30', endTime: '13:10', subject: 'MSE 2104: Physical Metallurgy Laboratory', teacher: 'MAS & MH (Md. Amran Sarker & Md Mehidi Hasan)', room: 'Metallurgy Lab - Level 2', type: 'Lab-B', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Tuesday', startTime: '10:40', endTime: '11:30', subject: 'ME 2127: Mechanics of Materials', teacher: 'MSM (Dr. Mohammad Sultan Mahmud)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Tuesday', startTime: '11:30', endTime: '12:20', subject: 'Hum 2127: Sociology & Accounting', teacher: 'FA (Farhana Afroj)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Tuesday', startTime: '12:20', endTime: '13:10', subject: 'MSE 2101: Class Test 1', teacher: 'MAS (Md. Amran Sarker)', room: 'MSE 311', type: 'CT', status: 'Normal', marks: '20', syllabus: '• Crystal Structures\\n• Miller Indices\\n• Imperfections in Solids' },
      { day: 'Wednesday', startTime: '08:00', endTime: '10:30', subject: 'MSE 2102: Polymer Science and Engineering Laboratory', teacher: 'NMN & MAS (Nadim Mahmood Nayeem & Md. Amran Sarker)', room: 'Polymer Lab - Block D', type: 'Lab-A', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Wednesday', startTime: '11:30', endTime: '12:20', subject: 'MSE 2103: Thermodynamics of Materials', teacher: 'MH/ARH (Md Mehidi Hasan / Arman Hossain)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Thursday', startTime: '08:00', endTime: '08:50', subject: 'MSE 2101: Introduction to MSE', teacher: 'NMN (Nadim Mahmood Nayeem)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Cancelled', syllabus: '', marks: '' },
      { day: 'Thursday', startTime: '08:50', endTime: '09:40', subject: 'Math 2127: Mathematics-III', teacher: 'AH (S.M. Arif Hossen)', room: 'MSE 311 / 312', type: 'Lecture', status: 'Normal', syllabus: '', marks: '' },
      { day: 'Thursday', startTime: '10:40', endTime: '12:20', subject: 'ME 2128: Mechanics of Materials Sessional', teacher: 'MSM (Dr. Mohammad Sultan Mahmud)', room: 'Solid Mechanics Lab', type: 'Lab', status: 'Normal', syllabus: '', marks: '' },
    ];

    let events = [...BASELINE_EVENTS];
    let selectedGroup = 'All';
    let currentTheme = 'light';
    let isSyncing = false;

    function esc(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function timeToMinutes(t) {
      if (!t) return 0;
      const parts = String(t).trim().split(':');
      return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
    }

    function formatTo12Hour(t) {
      const m = timeToMinutes(t);
      const h24 = Math.floor(m / 60) % 24;
      const min = String(m % 60).padStart(2, '0');
      const suffix = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      return h12 + ':' + min + ' ' + suffix;
    }

    function formatCompactRoom(raw) {
      const trimmed = String(raw || '').trim();
      if (!trimmed) return 'TBA';
      const beforeDash = trimmed.split(/[\\u002D\\u2010-\\u2015\\u2212]/)[0].trim();
      return beforeDash || trimmed;
    }

    function splitSubject(subject) {
      const s = String(subject || '').trim();
      const idx = s.indexOf(':');
      if (idx !== -1) {
        return { code: s.slice(0, idx).trim(), title: s.slice(idx + 1).trim() };
      }
      return { code: s, title: '' };
    }

    function parseEventMeta(type, subject, syllabus) {
      const rawType = String(type || '').trim().toLowerCase();
      let category = 'LECTURE';
      if (rawType.includes('exam') || rawType === 'ct' || rawType.startsWith('test') || rawType === 'tf') {
        category = 'EXAM';
      } else if (rawType.includes('lab') || rawType.includes('sessional')) {
        category = 'LAB';
      }

      let groupVariant = null;
      if (category === 'LAB') {
        const sources = [rawType, String(subject || '').toLowerCase(), String(syllabus || '').toLowerCase()];
        for (const text of sources) {
          if (!text) continue;
          if (/lab[-_\\s]?a\\s*[,\\/&]\\s*b\\b|grp[-_\\s]?a\\s*[,\\/&]\\s*b\\b|group[-_\\s]?a\\s*[,\\/&]\\s*b\\b|\\(a\\s*[,\\/&]\\s*b\\)|\\[a\\s*[,\\/&]\\s*b\\]/i.test(text)) {
            groupVariant = 'A/B';
            break;
          }
          if (/[-_\\s\\(\\[]grp[-_\\s]?a[\\]\\)]?|[-_\\s\\(\\[]group[-_\\s]?a[\\]\\)]?|\\bgrp[-_\\s]?a\\b|\\bgroup[-_\\s]?a\\b|[-_\\s]a\\b|\\[a\\]|\\(a\\)/i.test(text)) {
            groupVariant = 'A';
            break;
          }
          if (/[-_\\s\\(\\[]grp[-_\\s]?b[\\]\\)]?|[-_\\s\\(\\[]group[-_\\s]?b[\\]\\)]?|\\bgrp[-_\\s]?b\\b|\\bgroup[-_\\s]?b\\b|[-_\\s]b\\b|\\[b\\]|\\(b\\)/i.test(text)) {
            groupVariant = 'B';
            break;
          }
        }
      }

      const cleanSyllabus = String(syllabus || '').trim();
      return {
        category,
        groupVariant,
        hasReportDue: category === 'LAB' && cleanSyllabus.length > 0,
        examLabel: rawType === 'ct' ? 'CT' : 'Exam',
      };
    }

    function isUppercaseCode(val) {
      const t = String(val || '').trim();
      return t.length > 0 && /^[A-Z0-9\\s&/.,-]+$/.test(t) && /[A-Z]/.test(t);
    }

    function isLectureType(eventType) {
      const raw = String(eventType || '').trim().toLowerCase();
      if (!raw) return false;
      if (raw.includes('exam') || raw === 'ct' || raw.startsWith('test') || raw === 'tf' || raw.includes('final') || raw.includes('lab') || raw.includes('sessional')) return false;
      return raw.includes('lecture') || raw === 'class' || raw === 'theory';
    }

    function splitTopLevelFaculty(input) {
      const parts = [];
      const connectors = [];
      let cur = '';
      let depth = 0;
      let pending = null;
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === '(') { depth++; cur += ch; }
        else if (ch === ')') { depth = Math.max(0, depth - 1); cur += ch; }
        else if (depth === 0 && (ch === '/' || ch === '&')) {
          if (cur.trim()) {
            if (parts.length > 0 && pending) connectors.push(pending);
            parts.push(cur.trim());
          }
          pending = ch;
          cur = '';
        } else {
          cur += ch;
        }
      }
      if (cur.trim()) {
        if (parts.length > 0 && pending) connectors.push(pending);
        parts.push(cur.trim());
      }
      return { parts, connectors };
    }

    function parseSingleFaculty(chunk) {
      const t = String(chunk || '').trim();
      if (!t || ['tba', 'n/a', 'na', '-', 'none'].includes(t.toLowerCase())) return null;

      const hyphen = t.match(/^(.+?)\\s*[-–—]\\s*(.+)$/);
      if (hyphen) {
        const left = hyphen[1].trim();
        const right = hyphen[2].trim();
        if (isUppercaseCode(left) && !isUppercaseCode(right)) return { initials: left, fullName: right, display: right + ' - ' + left };
        if (isUppercaseCode(right) && !isUppercaseCode(left)) return { initials: right, fullName: left, display: left + ' - ' + right };
      }

      const paren = t.match(/^([^()]+?)\\s*\\(([^()]+)\\)$/);
      if (paren) {
        const p = paren[1].trim();
        const inner = paren[2].trim();
        if (isUppercaseCode(p) && /[a-z]/.test(inner)) return { initials: p, fullName: inner, display: inner + ' - ' + p };
        if (isUppercaseCode(inner) && /[a-z]/.test(p)) return { initials: inner, fullName: p, display: p + ' - ' + inner };
        if (isUppercaseCode(p)) return { initials: p, fullName: '', display: p + ' (' + inner + ')' };
      }

      if (isUppercaseCode(t)) return { initials: t, fullName: '', display: t };
      return { initials: t, fullName: t, display: t };
    }

    function parseFacultySchedule(raw, eventType) {
      const t = String(raw || '').trim();
      if (!t) return { members: [], connectors: [] };
      const slashIsOr = isLectureType(eventType);
      const resolve = (sep) => (sep === '/' && slashIsOr ? 'or' : '&');

      const grouped = t.match(/^([^()]+?)\\s*\\(([^()]+)\\)$/);
      if (grouped) {
        const pRes = splitTopLevelFaculty(grouped[1].trim());
        const iRes = splitTopLevelFaculty(grouped[2].trim());
        if (pRes.parts.length > 0 && pRes.parts.length === iRes.parts.length) {
          const members = [];
          const connectors = [];
          for (let i = 0; i < pRes.parts.length; i++) {
            const m = parseSingleFaculty(pRes.parts[i] + ' (' + iRes.parts[i] + ')');
            if (m) {
              if (members.length > 0 && i > 0) {
                const rawSep = (pRes.connectors[i - 1] === '&' || iRes.connectors[i - 1] === '&') ? '&' : '/';
                connectors.push(resolve(rawSep));
              }
              members.push(m);
            }
          }
          if (members.length > 0) return { members, connectors };
        }
      }

      const res = splitTopLevelFaculty(t);
      const members = [];
      const connectors = [];
      res.parts.forEach((p, idx) => {
        const m = parseSingleFaculty(p);
        if (m) {
          if (members.length > 0 && idx > 0) connectors.push(resolve(res.connectors[idx - 1] || '&'));
          members.push(m);
        }
      });
      return { members, connectors };
    }

    function joinFaculty(items, connectors) {
      if (items.length === 0) return '';
      if (items.length === 1) return items[0];
      if (!connectors || connectors.length < items.length - 1) {
        return items.length === 2 ? items[0] + ' & ' + items[1] : items.slice(0, -1).join(', ') + ' & ' + items[items.length - 1];
      }
      const rel = connectors.slice(0, items.length - 1);
      if (items.length === 2) return items[0] + ' ' + rel[0] + ' ' + items[1];
      if (rel.every(c => c === rel[0])) return items.slice(0, -1).join(', ') + ' ' + rel[0] + ' ' + items[items.length - 1];
      let out = items[0];
      for (let i = 0; i < rel.length; i++) out += ' ' + rel[i] + ' ' + items[i + 1];
      return out;
    }

    function formatFacultyInitials(raw, eventType) {
      const parsed = parseFacultySchedule(raw, eventType);
      return joinFaculty(parsed.members.map(m => m.initials), parsed.connectors);
    }

    function matchesGroup(evt) {
      if (selectedGroup === 'All') return true;
      const meta = parseEventMeta(evt.type, evt.subject, evt.syllabus);
      if (!meta.groupVariant || meta.groupVariant === 'A/B') return true;
      if (selectedGroup === 'Group A') return meta.groupVariant === 'A';
      if (selectedGroup === 'Group B') return meta.groupVariant === 'B';
      return true;
    }

    function computeDynamicTotalMinutes() {
      let endMins = DEFAULT_DAY_END_MINUTES;
      events.forEach(e => {
        const em = timeToMinutes(e.endTime);
        if (em > endMins) endMins = em;
      });
      return Math.max(540, Math.ceil((endMins - DAY_START_MINUTES) / 50) * 50);
    }

    function getOperationalDays() {
      const set = new Set(WEEK_DAYS);
      events.forEach(e => {
        if (e.day === 'Saturday' || e.day === 'Friday') set.add(e.day);
      });
      const order = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      return order.filter(d => set.has(d));
    }

    function examExclamationSvg() {
      const outline = currentTheme === 'dark' ? '#100F0E' : '#EDE0D4';
      const fill = currentTheme === 'dark' ? '#E07862' : '#B4432C';
      return '<svg viewBox="0 0 15 26" fill="none" aria-hidden="true" class="w-full h-full block overflow-visible">' +
        '<path d="M7.5 2.8 Q7.6 1.2 9.3 1.7 L11.7 2.4 Q13.4 2.9 12.9 4.6 Q11.5 9.6 8.9 14.9 Q8.2 16.3 6.7 15.9 L5.8 15.65 Q4.2 15.2 4.8 13.8 Q7.0 8.5 7.5 2.8 Z" fill="' + fill + '" stroke="' + outline + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke" />' +
        '<rect x="2.2" y="18.5" width="5.2" height="5.2" rx="1.6" transform="rotate(14 4.8 21.1)" fill="' + fill + '" stroke="' + outline + '" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke" />' +
        '</svg>';
    }

    function renderGroupTabs() {
      document.querySelectorAll('.group-tab').forEach(btn => {
        const g = btn.getAttribute('data-group');
        const active = g === selectedGroup;
        btn.textContent = g;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.className = 'group-tab h-full px-4 text-xs font-medium rounded-full transition-colors cursor-pointer select-none whitespace-nowrap ' +
          (active
            ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
            : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100');
      });
    }

    function setGroupFilter(group) {
      selectedGroup = group;
      try { localStorage.setItem(GROUP_KEY, group); } catch (e) {}
      renderAll();
    }

    function applyTheme(theme) {
      currentTheme = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', currentTheme === 'dark');
    }

    function toggleTheme() {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(THEME_KEY, currentTheme); } catch (e) {}
      renderAll();
    }

    function getUpcomingEntries() {
      const now = new Date();
      const todayDay = now.getDay();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const dayMap = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };

      const scored = events
        .filter(e => e.status !== 'Cancelled' && matchesGroup(e))
        .map(evt => {
          const dNum = dayMap[evt.day];
          if (dNum === undefined) return null;
          const start = timeToMinutes(evt.startTime);
          const end = timeToMinutes(evt.endTime);
          let delta = dNum - todayDay;
          if (delta < 0 || (delta === 0 && nowMins >= end)) delta += 7;
          let rel = evt.day;
          if (delta === 0) rel = nowMins >= start ? 'Active Now' : 'Today';
          else if (delta === 1) rel = 'Tomorrow';
          return { event: evt, relativeLabel: rel, sortKey: delta * 1440 + start, delta, start, end };
        })
        .filter(Boolean)
        .sort((a, b) => a.sortKey - b.sortKey);

      if (scored.length === 0) return { hero: [], secondary: [] };

      const first = scored[0];
      const hero = scored.filter(item =>
        item.event.day === first.event.day &&
        item.start === first.start &&
        item.end === first.end
      );
      const heroSet = new Set(hero);
      const secondary = scored.filter(item => !heroSet.has(item)).slice(0, 2);
      return { hero, secondary };
    }

    function renderAtAGlance() {
      const heroContainer = document.getElementById('hero-card-container');
      const secContainer = document.getElementById('secondary-card-container');
      const { hero, secondary } = getUpcomingEntries();

      if (hero.length === 0) {
        heroContainer.innerHTML = '<div class="hero-surface rounded-[var(--se-tray-radius)] px-5 py-5 text-center text-xs text-stone-500 dark:text-stone-400">No upcoming classes in queue</div>';
        secContainer.innerHTML = '';
        return;
      }

      if (hero.length === 1) {
        const { event, relativeLabel } = hero[0];
        const { code, title } = splitSubject(event.subject);
        const meta = parseEventMeta(event.type, event.subject, event.syllabus);
        const isExam = meta.category === 'EXAM';
        const faculty = formatFacultyInitials(event.teacher, event.type);
        const timeLine = (relativeLabel === 'Active Now' ? 'Now' : relativeLabel) + ', ' + formatTo12Hour(event.startTime) + ' – ' + formatTo12Hour(event.endTime);

        heroContainer.innerHTML =
          '<button type="button" data-hero-idx="0" class="hero-surface hero-surface-interactive w-full text-left rounded-[var(--se-tray-radius)] px-5 py-4 sm:px-6 sm:py-5 cursor-pointer">' +
            '<div class="flex justify-between items-start gap-4">' +
              '<div class="min-w-0">' +
                '<div class="text-xl font-bold tracking-tight leading-none text-stone-900 dark:text-stone-100">' +
                  esc(code) + (isExam ? '<span class="font-semibold text-stone-500 dark:text-stone-400"> · ' + esc(meta.examLabel) + '</span>' : '') +
                '</div>' +
                (title ? '<div class="mt-1.5 text-sm font-normal leading-snug text-stone-500 dark:text-stone-400">' + esc(title) + '</div>' : '') +
                (faculty ? '<div class="mt-1 text-xs font-medium leading-snug text-stone-500 dark:text-stone-400">' + esc(faculty) + '</div>' : '') +
              '</div>' +
              '<div class="shrink-0 text-right mt-0.5">' +
                '<div class="text-[11px] font-medium uppercase tracking-wider leading-none text-stone-400">Room</div>' +
                '<div class="mt-1 text-xl font-bold tracking-tight leading-tight tabular-nums text-stone-900 dark:text-stone-100 whitespace-nowrap">' + esc(formatCompactRoom(event.room)) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="mt-3 pt-3 border-t divider-line flex items-center justify-between gap-2">' +
              '<span class="text-[16px] font-semibold tabular-nums tracking-[-0.01em] text-stone-900 dark:text-stone-100">' + esc(timeLine) + '</span>' +
              (!isExam && meta.groupVariant ? '<span class="text-[12px] font-semibold uppercase tracking-wide shrink-0 text-stone-400">' + esc(meta.groupVariant) + '</span>' : '') +
            '</div>' +
          '</button>';

        heroContainer.querySelector('[data-hero-idx="0"]').onclick = () => openModal(event);
      } else {
        const first = hero[0];
        const rowsHtml = hero.map((entry, idx) => {
          const { event } = entry;
          const { code, title } = splitSubject(event.subject);
          const meta = parseEventMeta(event.type, event.subject, event.syllabus);
          const isExam = meta.category === 'EXAM';
          const faculty = formatFacultyInitials(event.teacher, event.type);

          return (idx > 0 ? '<div aria-hidden="true" class="mx-5 sm:mx-6 h-px" style="background-color: var(--divider);"></div>' : '') +
            '<button type="button" data-hero-idx="' + idx + '" class="w-full text-left px-5 py-4 sm:px-6 sm:py-5 cursor-pointer hover:bg-stone-50/80 dark:hover:bg-white/[0.03] transition-colors">' +
            '<div class="flex justify-between items-start gap-4">' +
              '<div class="min-w-0">' +
                '<div class="flex items-baseline gap-2 min-w-0">' +
                  '<span class="text-lg sm:text-xl font-bold tracking-tight leading-none truncate text-stone-900 dark:text-stone-100">' + esc(code) + '</span>' +
                  (isExam ? '<span class="text-xs font-semibold shrink-0 text-stone-500 dark:text-stone-400">· ' + esc(meta.examLabel) + '</span>' : meta.groupVariant ? '<span class="text-[12px] font-semibold uppercase tracking-wide shrink-0 text-stone-400">' + esc(meta.groupVariant) + '</span>' : '') +
                '</div>' +
                (title ? '<div class="mt-1.5 text-xs sm:text-sm font-normal leading-snug truncate text-stone-500 dark:text-stone-400">' + esc(title) + '</div>' : '') +
                (faculty ? '<div class="mt-1 text-xs font-medium leading-snug truncate text-stone-500 dark:text-stone-400">' + esc(faculty) + '</div>' : '') +
              '</div>' +
              '<div class="shrink-0 text-right mt-0.5">' +
                '<div class="text-[11px] font-medium uppercase tracking-wider leading-none text-stone-400">Room</div>' +
                '<div class="mt-1 text-lg sm:text-xl font-bold tracking-tight leading-tight tabular-nums text-stone-900 dark:text-stone-100 whitespace-nowrap">' + esc(formatCompactRoom(event.room)) + '</div>' +
              '</div>' +
            '</div>' +
          '</button>';
        }).join('');

        const timeLine = (first.relativeLabel === 'Active Now' ? 'Now' : first.relativeLabel) + ', ' + formatTo12Hour(first.event.startTime) + ' – ' + formatTo12Hour(first.event.endTime);

        heroContainer.innerHTML =
          '<div class="hero-surface overflow-hidden rounded-[var(--se-tray-radius)] flex flex-col">' +
            '<div class="flex flex-col">' + rowsHtml + '</div>' +
            '<div aria-hidden="true" class="mx-5 sm:mx-6 h-px" style="background-color: var(--divider);"></div>' +
            '<div class="px-5 py-3.5 sm:px-6 sm:py-4">' +
              '<span class="text-[15px] sm:text-[16px] font-semibold tabular-nums text-stone-900 dark:text-stone-100">' + esc(timeLine) + '</span>' +
            '</div>' +
          '</div>';

        heroContainer.querySelectorAll('[data-hero-idx]').forEach(btn => {
          const i = parseInt(btn.getAttribute('data-hero-idx'), 10);
          btn.onclick = () => openModal(hero[i].event);
        });
      }

      if (secondary.length === 0) {
        secContainer.innerHTML = '';
        return;
      }

      const secRows = secondary.map((entry, idx) => {
        const { event, relativeLabel } = entry;
        const { code } = splitSubject(event.subject);
        const rel = relativeLabel === 'Active Now' ? 'Now' : relativeLabel;
        return (idx > 0 ? '<div aria-hidden="true" class="mx-5 sm:mx-6 h-px" style="background-color: var(--divider);"></div>' : '') +
          '<button type="button" data-sec-idx="' + idx + '" class="w-full px-5 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-stone-50/80 dark:hover:bg-white/[0.03] transition-colors">' +
          '<div class="flex items-center gap-3 min-w-0">' +
            '<span class="text-xs font-medium tabular-nums shrink-0 text-stone-500 dark:text-stone-400">' + esc(rel + ', ' + formatTo12Hour(event.startTime)) + '</span>' +
            '<span class="text-xs sm:text-sm font-semibold truncate text-stone-900 dark:text-stone-100">' + esc(code) + '</span>' +
          '</div>' +
          '<span class="text-xs font-medium tabular-nums shrink-0 text-stone-500 dark:text-stone-400 whitespace-nowrap">' + esc(formatCompactRoom(event.room)) + '</span>' +
        '</button>';
      }).join('');

      secContainer.innerHTML = '<div class="secondary-surface overflow-hidden rounded-[var(--se-tray-radius)] flex flex-col">' + secRows + '</div>';
      secContainer.querySelectorAll('[data-sec-idx]').forEach(btn => {
        const i = parseInt(btn.getAttribute('data-sec-idx'), 10);
        btn.onclick = () => openModal(secondary[i].event);
      });
    }

    function assignLanes(dayEvents) {
      const sorted = dayEvents
        .map((evt, idx) => ({ evt, idx, start: timeToMinutes(evt.startTime), end: timeToMinutes(evt.endTime) }))
        .sort((a, b) => a.start - b.start || a.end - b.end);

      const clusters = [];
      sorted.forEach(item => {
        let placed = false;
        for (const c of clusters) {
          if (item.start < c.maxEnd) {
            c.items.push(item);
            c.maxEnd = Math.max(c.maxEnd, item.end);
            placed = true;
            break;
          }
        }
        if (!placed) clusters.push({ items: [item], maxEnd: item.end });
      });

      const out = [];
      clusters.forEach(c => {
        const lanes = [];
        c.items.forEach(item => {
          let lane = lanes.findIndex(end => item.start >= end);
          if (lane === -1) { lane = lanes.length; lanes.push(item.end); }
          else lanes[lane] = item.end;
          out.push({ evt: item.evt, laneIndex: lane, laneCount: 1 });
        });
        const count = Math.max(1, lanes.length);
        out.slice(out.length - c.items.length).forEach(entry => { entry.laneCount = count; });
      });
      return out;
    }

    function renderGrid() {
      const days = getOperationalDays();
      const totalMins = computeDynamicTotalMinutes();
      const now = new Date();
      const todayName = now.toLocaleDateString('en-US', { weekday: 'long' });
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const nowOffset = (nowMins >= DAY_START_MINUTES && nowMins <= DAY_START_MINUTES + totalMins) ? nowMins - DAY_START_MINUTES : null;
      const nowPercent = nowOffset !== null ? (nowOffset / totalMins) * 100 : null;

      const jumpLabel = document.getElementById('jump-label');
      if (jumpLabel) jumpLabel.textContent = nowOffset !== null ? 'Now' : 'Next';

      const canvas = document.getElementById('timeline-canvas');
      if (canvas) canvas.style.minWidth = Math.max(1140, Math.round((totalMins / 540) * 1300)) + 'px';

      // Day Column
      const dayCol = document.getElementById('day-column');
      dayCol.innerHTML = days.map(day => {
        const isToday = day.toLowerCase() === todayName.toLowerCase();
        const count = events.filter(e => e.day === day && e.status !== 'Cancelled' && matchesGroup(e)).length;
        return '<div class="h-[5.75rem] px-2 py-1.5 flex items-center justify-center">' +
          '<div class="w-full h-full rounded-xl flex flex-col items-center justify-center text-center ' + (isToday ? 'day-today-surface' : 'tile-surface text-stone-900 dark:text-stone-100') + '">' +
            '<span class="font-bold text-base tracking-tight leading-none">' + esc(day.slice(0, 3)) + '</span>' +
            '<span class="mt-1.5 text-[11px] opacity-75 leading-none tabular-nums">' + count + (count === 1 ? ' class' : ' classes') + '</span>' +
          '</div>' +
        '</div>';
      }).join('');

      // Period Gridlines & Time Axis
      const gridlines = document.getElementById('period-gridlines');
      const axis = document.getElementById('time-axis');
      const markers = ACADEMIC_PERIODS.filter(t => timeToMinutes(t) <= DAY_START_MINUTES + totalMins);

      gridlines.innerHTML = markers.map(t => {
        const left = ((timeToMinutes(t) - DAY_START_MINUTES) / totalMins) * 100;
        return '<div style="left:' + left + '%; border-color: var(--divider);" class="absolute top-0 bottom-0 w-px border-l"></div>';
      }).join('');

      let axisHtml = markers.map(t => {
        const left = ((timeToMinutes(t) - DAY_START_MINUTES) / totalMins) * 100;
        const collides = nowPercent !== null && Math.abs(left - nowPercent) < 5.5;
        return '<div style="left:' + left + '%;" class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-[11px] font-medium tabular-nums whitespace-nowrap text-stone-500 dark:text-stone-400/90 ' + (collides ? 'opacity-0' : '') + '">' + esc(formatTo12Hour(t)) + '</div>';
      }).join('');

      if (nowPercent !== null) {
        axisHtml += '<div style="left:' + nowPercent + '%; background-color: var(--crimson); color: var(--crimson-ink);" class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 -mt-[1.5px] z-20 h-7 px-3 rounded-full text-[12px] font-semibold tabular-nums inline-flex items-center justify-center whitespace-nowrap shadow-[0_2px_6px_rgba(28,25,23,0.12),0_6px_14px_-3px_rgba(28,25,23,0.12)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.34),0_6px_16px_-3px_rgba(0,0,0,0.36)]">' +
          esc(formatTo12Hour(Math.floor(nowMins / 60) + ':' + String(nowMins % 60).padStart(2, '0'))) +
          '</div>';
      }
      axis.innerHTML = axisHtml;

      // Day Tracks
      const tracksEl = document.getElementById('tracks-container');
      tracksEl.innerHTML = '';

      days.forEach(day => {
        const isToday = day.toLowerCase() === todayName.toLowerCase();
        const row = document.createElement('div');
        row.className = 'relative h-[5.75rem] px-6 py-[3px]';

        const inner = document.createElement('div');
        inner.className = 'relative w-full h-full';

        if (isToday && nowPercent !== null) {
          const line = document.createElement('div');
          line.style.left = nowPercent + '%';
          line.style.marginLeft = '-1.25px';
          line.style.backgroundColor = 'var(--crimson)';
          line.className = 'absolute top-0 bottom-0 w-[2.5px] rounded-full z-[15] pointer-events-none shadow-[0_2px_6px_rgba(28,25,23,0.12),0_6px_14px_-3px_rgba(28,25,23,0.12)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.34),0_6px_16px_-3px_rgba(0,0,0,0.36)]';
          inner.appendChild(line);
        }

        const slotWrap = document.createElement('div');
        slotWrap.className = 'w-full h-full py-[3px]';
        const slotTrack = document.createElement('div');
        slotTrack.className = 'relative w-full h-full';

        const visibleDayEvents = events.filter(e => e.day === day && matchesGroup(e));
        const positioned = assignLanes(visibleDayEvents);

        if (positioned.length === 0) {
          slotTrack.innerHTML = '<div class="h-full flex items-center justify-center text-xs text-stone-400 dark:text-stone-500">No classes scheduled for ' + esc(day) + '</div>';
        } else {
          positioned.forEach(({ evt, laneIndex, laneCount }) => {
            const start = timeToMinutes(evt.startTime);
            const end = timeToMinutes(evt.endTime);
            const dur = Math.max(20, end - start);
            const left = Math.max(0, ((start - DAY_START_MINUTES) / totalMins) * 100);
            const width = Math.max(2, Math.min(100 - left, (dur / totalMins) * 100));

            const isSplit = laneCount > 1;
            const gap = 3.75;
            const height = isSplit ? (100 - (laneCount - 1) * gap) / laneCount : 100;
            const top = isSplit ? laneIndex * (height + gap) : 0;

            const isCancelled = evt.status === 'Cancelled';
            const meta = parseEventMeta(evt.type, evt.subject, evt.syllabus);
            const isExam = meta.category === 'EXAM';
            const isLab = meta.category === 'LAB';
            const { code } = splitSubject(evt.subject);
            const faculty = formatFacultyInitials(evt.teacher, evt.type);

            const tile = document.createElement('button');
            tile.type = 'button';
            tile.style.left = left + '%';
            tile.style.width = width + '%';
            tile.style.top = top + '%';
            tile.style.height = height + '%';
            tile.onclick = () => openModal(evt);
            tile.title = evt.subject + ' (' + formatTo12Hour(evt.startTime) + ' – ' + formatTo12Hour(evt.endTime) + ')';

            tile.className = 'absolute rounded-xl text-left cursor-pointer overflow-visible px-3 py-2 flex flex-col justify-between ' +
              (isCancelled
                ? 'bg-transparent border border-transparent text-stone-900 dark:text-stone-100 hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                : 'tile-surface text-stone-900 dark:text-stone-100 z-10');

            let badge = '';
            if (!isCancelled && isExam) {
              badge = '<span style="top:-8px; right:-2px; width:16px; height:27px;" class="pointer-events-none absolute z-20 block">' + examExclamationSvg() + '</span>';
            }

            if (isCancelled) {
              tile.innerHTML = '<div class="my-auto text-sm font-bold tracking-tight line-through opacity-45 truncate whitespace-nowrap">' + esc(code) + '</div>';
            } else {
              const topMeta = isExam
                ? esc(formatTo12Hour(evt.startTime)) + ' · <span class="font-semibold">' + esc(meta.examLabel) + '</span>'
                : isLab
                ? esc(formatTo12Hour(evt.startTime)) + ' · ' + esc(meta.groupVariant ? 'Lab (' + meta.groupVariant + ')' : 'Lab')
                : esc(formatTo12Hour(evt.startTime));

              tile.innerHTML = badge +
                '<div class="text-[11.5px] font-medium tabular-nums text-stone-500 dark:text-stone-400 leading-none truncate ' + (isExam ? 'pr-3' : '') + '">' + topMeta + '</div>' +
                '<div class="text-sm font-bold tracking-tight leading-none truncate my-auto">' + esc(code) + '</div>' +
                (isSplit ? '' : '<div class="text-[11.5px] tabular-nums text-stone-500 dark:text-stone-400 leading-none truncate">' +
                  '<span class="font-medium">' + esc(formatCompactRoom(evt.room)) + '</span>' +
                  (faculty ? ' · ' + esc(faculty) : '') +
                '</div>');
            }

            slotTrack.appendChild(tile);
          });
        }

        slotWrap.appendChild(slotTrack);
        inner.appendChild(slotWrap);
        row.appendChild(inner);
        tracksEl.appendChild(row);
      });
    }

    function openModal(evt) {
      const modal = document.getElementById('event-modal');
      const backdrop = document.getElementById('modal-backdrop');
      const sheet = document.getElementById('modal-sheet');
      const eyebrow = document.getElementById('modal-eyebrow');
      const subject = document.getElementById('modal-subject');
      const sylRow = document.getElementById('modal-syllabus-row');
      const sylLabel = document.getElementById('modal-syllabus-label');
      const sylBody = document.getElementById('modal-syllabus-body');
      const timeEl = document.getElementById('modal-time');
      const roomEl = document.getElementById('modal-room');
      const facRow = document.getElementById('modal-faculty-row');
      const facEl = document.getElementById('modal-faculty');

      const meta = parseEventMeta(evt.type, evt.subject, evt.syllabus);
      const isCancelled = evt.status === 'Cancelled';
      const isLab = meta.category === 'LAB';
      const isExam = meta.category === 'EXAM';

      let eyebrowHtml = esc(isLab ? 'Lab' : isExam ? 'Exam' : 'Lecture');
      if (meta.groupVariant) {
        const groupText = meta.groupVariant === 'A/B' ? 'Group A & B' : 'Group ' + meta.groupVariant;
        eyebrowHtml += ' for <span class="font-bold text-[#B4432C] dark:text-[#E07862]">' + esc(groupText) + '</span>';
      }
      eyebrowHtml += ' on ' + esc(evt.day);
      if (evt.marks && String(evt.marks).trim()) {
        const mText = /mark/i.test(evt.marks) ? evt.marks : evt.marks + ' Marks';
        eyebrowHtml += '<span class="tabular-nums">, for ' + esc(mText) + '</span>';
      }
      if (isCancelled) eyebrowHtml += ', Canceled';
      eyebrow.innerHTML = eyebrowHtml;

      subject.textContent = evt.subject || '';
      subject.className = 'text-lg sm:text-xl font-bold tracking-tight leading-snug mb-4 ' +
        (isCancelled ? 'line-through text-stone-500' : 'text-stone-900 dark:text-stone-100');

      const sylLines = String(evt.syllabus || '')
        .replace(/\\\\n/g, '\\n')
        .split(/\\r?\\n/)
        .map(s => s.replace(/^[•\\-*▸]\\s*/, '').trim())
        .filter(Boolean);

      if (sylLines.length > 0) {
        sylRow.classList.remove('hidden');
        sylLabel.textContent = isLab ? 'Report Due' : 'Syllabus';
        sylBody.innerHTML = sylLines.map(line => '<p>' + esc(line) + '</p>').join('');
      } else {
        sylRow.classList.add('hidden');
      }

      timeEl.textContent = formatTo12Hour(evt.startTime) + ' – ' + formatTo12Hour(evt.endTime);
      // Expanded modal always displays the full room entry
      roomEl.textContent = (evt.room && String(evt.room).trim()) ? String(evt.room).trim() : 'Room TBA';

      const parsedFac = parseFacultySchedule(evt.teacher, evt.type);
      if (parsedFac.members.length === 0) {
        facRow.classList.remove('hidden');
        facEl.innerHTML = '<p>Not designated</p>';
      } else if (parsedFac.members.length === 1) {
        facRow.classList.remove('hidden');
        facEl.innerHTML = '<p>' + esc(parsedFac.members[0].display) + '</p>';
      } else {
        facRow.classList.remove('hidden');
        facEl.innerHTML = parsedFac.members.map((m, idx) => {
          const next = parsedFac.connectors[idx];
          return '<p>' + esc(m.display) + (next === 'or' ? '<span class="font-normal text-stone-500 dark:text-stone-400"> or</span>' : '') + '</p>';
        }).join('');
      }

      modal.classList.remove('hidden');
      modal.classList.add('flex');
      backdrop.classList.remove('modal-backdrop-open');
      sheet.classList.remove('modal-sheet-open');
      const cardHeight = sheet.offsetHeight || 360;
      const ratio = Math.max(0.45, Math.min(1.45, cardHeight / 460));
      const enterScale = Math.max(0.88, Math.min(0.975, 1 - 14 / Math.max(cardHeight, 140)));
      const enterY = Math.round(Math.min(cardHeight * 0.12, 42));
      const openMs = Math.round(280 * Math.sqrt(ratio));
      sheet.style.setProperty('--modal-enter-scale', enterScale.toFixed(4));
      sheet.style.setProperty('--modal-enter-y', enterY + 'px');
      sheet.style.setProperty('--modal-open-ms', openMs + 'ms');
      backdrop.style.setProperty('--modal-open-ms', Math.round(openMs * 0.85) + 'ms');
      void sheet.offsetWidth;
      backdrop.classList.add('modal-backdrop-open');
      sheet.classList.add('modal-sheet-open');
    }

    function closeModal() {
      const modal = document.getElementById('event-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function scrollToNowOrNext() {
      const scroller = document.getElementById('timeline-scroller');
      const canvas = document.getElementById('timeline-canvas');
      if (!scroller || !canvas) return;
      const totalMins = computeDynamicTotalMinutes();
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      let targetMins = nowMins;
      if (nowMins < DAY_START_MINUTES || nowMins > DAY_START_MINUTES + totalMins) {
        const up = getUpcomingEntries();
        targetMins = up.hero[0] ? timeToMinutes(up.hero[0].event.startTime) : DAY_START_MINUTES + 160;
      }
      const ratio = Math.max(0, Math.min(1, (targetMins - DAY_START_MINUTES) / totalMins));
      const targetLeft = Math.max(0, ratio * canvas.scrollWidth - scroller.clientWidth * 0.45);
      scroller.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }

    // RFC-4180 aware CSV parser (handles quoted commas and multi-line syllabus cells)
    function parseCsv(text) {
      const rows = [];
      let row = [];
      let cell = '';
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];
        if (inQuotes) {
          if (ch === '"' && next === '"') { cell += '"'; i++; }
          else if (ch === '"') inQuotes = false;
          else cell += ch;
        } else {
          if (ch === '"') inQuotes = true;
          else if (ch === ',') { row.push(cell); cell = ''; }
          else if (ch === '\\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
          else if (ch === '\\r') { /* skip */ }
          else cell += ch;
        }
      }
      if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
      return rows;
    }

    async function fetchAndSync() {
      if (isSyncing || !DEFAULT_CSV_URL) return;
      isSyncing = true;
      const icon = document.getElementById('refresh-icon');
      const note = document.getElementById('sync-note');
      const btn = document.getElementById('btn-refresh');
      if (btn) btn.disabled = true;
      if (icon) icon.classList.add('spin-soft');
      if (note) note.textContent = 'Syncing…';

      try {
        const sep = DEFAULT_CSV_URL.includes('?') ? '&' : '?';
        const res = await fetch(DEFAULT_CSV_URL + sep + '_cb=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const csvText = await res.text();
        const rows = parseCsv(csvText);
        if (rows.length < 2) throw new Error('Empty feed');

        const headers = rows[0].map(h => h.toLowerCase().replace(/[^a-z]/g, ''));
        const idxDay = headers.findIndex(h => h.includes('day'));
        const idxStart = headers.findIndex(h => h.includes('start'));
        const idxEnd = headers.findIndex(h => h.includes('end'));
        const idxSub = headers.findIndex(h => h.includes('sub') || h.includes('course'));
        const idxTeach = headers.findIndex(h => h.includes('teach') || h.includes('faculty') || h.includes('proctor'));
        const idxRoom = headers.findIndex(h => h.includes('room'));
        const idxType = headers.findIndex(h => h.includes('type'));
        const idxStatus = headers.findIndex(h => h.includes('stat'));
        const idxSyl = headers.findIndex(h => h.includes('syl') || h.includes('note'));
        const idxMarks = headers.findIndex(h => h.includes('mark'));

        const parsed = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          const day = (r[idxDay] || '').trim();
          const subject = (r[idxSub] || '').trim();
          if (!day || !subject) continue;
          const lowerType = (r[idxType] || '').trim().toLowerCase();
          if (lowerType.includes('assignment') || lowerType === 'tf' || lowerType.includes('final')) continue;

          parsed.push({
            day: day,
            startTime: (r[idxStart] || '08:00').trim(),
            endTime: (r[idxEnd] || '08:50').trim(),
            subject: subject,
            teacher: (r[idxTeach] || '').trim(),
            room: (r[idxRoom] || '').trim(),
            type: (r[idxType] || 'Lecture').trim(),
            status: (r[idxStatus] || 'Normal').trim(),
            syllabus: (r[idxSyl] || '').trim(),
            marks: (r[idxMarks] || '').trim(),
          });
        }

        if (parsed.length > 0) {
          events = parsed;
          try { localStorage.setItem(CACHE_KEY, JSON.stringify(parsed)); } catch (e) {}
          if (note) note.textContent = 'Synced ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          renderAll();
        }
      } catch (err) {
        if (note) note.textContent = 'Offline copy';
      } finally {
        isSyncing = false;
        if (btn) btn.disabled = false;
        if (icon) icon.classList.remove('spin-soft');
      }
    }

    function renderAll() {
      renderGroupTabs();
      renderAtAGlance();
      renderGrid();
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    window.addEventListener('DOMContentLoaded', () => {
      try {
        const savedTheme = localStorage.getItem(THEME_KEY);
        if (savedTheme === 'dark' || savedTheme === 'light') applyTheme(savedTheme);
        else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) applyTheme('dark');

        const savedGroup = localStorage.getItem(GROUP_KEY);
        if (savedGroup === 'All' || savedGroup === 'Group A' || savedGroup === 'Group B') selectedGroup = savedGroup;

        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) events = parsed;
        }
      } catch (e) {}

      renderAll();
      if (DEFAULT_CSV_URL) fetchAndSync();
      setInterval(renderAll, 60000);
    });
  </script>
</body>
</html>`;
}
