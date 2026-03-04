<script>
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import {
    CalendarClock,
    ClipboardList,
    Database,
    FolderTree,
    History,
    House,
    SquarePlus,
    Table2
  } from '@lucide/svelte';
  import { applyThemePreference, initTheme, watchSystemTheme } from '$lib/theme';

  const navSections = [
    {
      heading: 'Home',
      links: [{ href: '/index.html', label: 'Dashboard', icon: House }]
    },
    {
      heading: 'Browse',
      links: [
        { href: '/schedules.html', label: 'Schedules', icon: CalendarClock },
        { href: '/schedules/new.html', label: 'New Schedule', icon: SquarePlus },
        { href: '/templates.html', label: 'Templates', icon: ClipboardList },
        { href: '/groups.html', label: 'Groups', icon: FolderTree }
      ]
    },
    {
      heading: 'History',
      links: [
        { href: '/history.html', label: 'Runs', icon: History },
        { href: '/data.html', label: 'Data', icon: Database }
      ]
    }
  ];

  let themePreference = 'system';
  let resolvedThemeLabel = 'light';
  let asideCollapsed = false;
  let isLargeViewport = true;
  let asideIsCollapsed = false;

  function resolveThemeFromPreference(preference) {
    if (preference === 'system') {
      if (typeof window === 'undefined') return 'light';
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return preference;
  }

  function syncResolvedTheme() {
    resolvedThemeLabel = resolveThemeFromPreference(themePreference);
  }

  function syncAsideMode() {
    asideIsCollapsed = !isLargeViewport || asideCollapsed;
  }

  onMount(() => {
    themePreference = initTheme();
    syncResolvedTheme();
    asideCollapsed = localStorage.getItem('openweb-aside-collapsed') === '1';
    const viewportQuery = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => {
      isLargeViewport = viewportQuery.matches;
      syncAsideMode();
    };
    syncViewport();
    viewportQuery.addEventListener('change', syncViewport);
    const stopWatching = watchSystemTheme(() => {
      themePreference = 'system';
      syncResolvedTheme();
    });
    return () => {
      stopWatching();
      viewportQuery.removeEventListener('change', syncViewport);
    };
  });

  function toggleTheme() {
    const next = resolvedThemeLabel === 'dark' ? 'light' : 'dark';
    themePreference = next;
    applyThemePreference(next);
    syncResolvedTheme();
  }

  function toggleAside() {
    if (!isLargeViewport) return;
    asideCollapsed = !asideCollapsed;
    localStorage.setItem('openweb-aside-collapsed', asideCollapsed ? '1' : '0');
    syncAsideMode();
  }

  function isActive(href) {
    const path = $page.url.pathname;
    if (href === '/index.html') {
      return path === '/' || path === '/index.html';
    }
    return path === href;
  }
</script>

<svelte:head>
  <title>WebCron</title>
</svelte:head>

<div class="h-screen overflow-hidden bg-background text-foreground">
  <div class="mx-auto flex h-full w-full max-w-[1800px] flex-col">
    <header class="border-b border-border/70 bg-card/70 px-4 py-3 backdrop-blur-sm lg:px-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center">
          {#if isLargeViewport}
            <button
              class="inline-flex h-9 w-9 items-center justify-center rounded-l-md rounded-r-none border border-border border-r-0 bg-background/90 text-foreground transition hover:bg-muted"
              on:click={toggleAside}
              aria-expanded={!asideIsCollapsed}
              aria-label={asideIsCollapsed ? 'Show menu' : 'Hide menu'}
            >
              <svg
                class={`h-4 w-4 transition-transform ${asideIsCollapsed ? '' : 'rotate-180'}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
              <span class="sr-only">{asideIsCollapsed ? 'Show menu' : 'Hide menu'}</span>
            </button>
          {/if}
          <div
            class={`flex h-9 items-center gap-2 border border-border bg-background/90 px-3 ${
              isLargeViewport ? 'rounded-r-md' : 'rounded-md'
            }`}
          >
            <Table2 class="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2} />
            <span class="text-sm font-semibold tracking-tight">WebCron</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            class="rounded-md border border-border bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
            on:click={toggleTheme}
          >
            Theme: {resolvedThemeLabel === 'dark' ? 'Dark' : 'Light'}
          </button>
        </div>
      </div>
    </header>

    <div
      class={`min-h-0 grid flex-1 ${
        asideIsCollapsed ? 'grid-cols-[72px_1fr]' : 'grid-cols-[300px_1fr]'
      }`}
    >
      <aside
        class="h-full overflow-auto border-r border-border/70 bg-card/70 p-3 backdrop-blur-sm"
      >
      <nav class="space-y-2">
        {#each navSections as section, sectionIndex}
          <div class={sectionIndex > 0 ? 'pt-3' : ''}>
            {#if sectionIndex > 0}
              <div class="mb-2 h-px bg-border/70"></div>
            {/if}
            {#if !asideIsCollapsed}
              <p class="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground/90">
                {section.heading}
              </p>
            {/if}
            <div class="space-y-0.5">
              {#each section.links as link}
                <a
                  href={link.href}
                  class={`group flex items-center rounded-md border border-transparent py-2 text-sm transition ${
                    asideIsCollapsed ? 'justify-center px-2' : 'gap-2 px-2.5'
                  } ${
                    isActive(link.href)
                      ? 'border-border/80 bg-muted text-foreground'
                      : 'text-muted-foreground hover:border-border/70 hover:bg-muted/70 hover:text-foreground'
                  }`}
                  title={asideIsCollapsed ? link.label : undefined}
                >
                  <svelte:component
                    this={link.icon}
                    class={`h-4 w-4 shrink-0 transition ${
                      isActive(link.href)
                        ? 'text-foreground/90'
                        : 'text-muted-foreground/80 group-hover:text-foreground/85'
                    }`}
                    strokeWidth={2}
                  />
                  {#if !asideIsCollapsed}
                    <span class="truncate">{link.label}</span>
                  {/if}
                </a>
              {/each}
            </div>
          </div>
        {/each}
      </nav>
      </aside>

      <main class="h-full overflow-auto p-6 lg:p-10">
        <slot />
      </main>
    </div>
  </div>
</div>
