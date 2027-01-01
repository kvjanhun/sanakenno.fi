/**
 * Open-source and open-data attribution records used across Sanakenno.
 */

export interface OpenLicenseEntry {
  name: string;
  license: string;
  copyright: string;
  url: string;
  type?: 'data' | 'library' | 'tool';
}

export const OPEN_LICENSES: readonly OpenLicenseEntry[] = [
  {
    name: 'Kotus (Nykysuomen sanalista)',
    license: 'CC BY 4.0',
    copyright: 'Kotimaisten kielten keskus',
    url: 'https://kotus.fi/sanakirjat/kielitoimiston-sanakirja/nykysuomen-sana-aineistot/nykysuomen-sanalista',
    type: 'data',
  },
  {
    name: 'Kotus (Vuoden sanapoiminnot 2010–2026)',
    license: 'Lähdeviite',
    copyright: 'Kotimaisten kielten keskus',
    url: 'https://kotus.fi/ajankohtaista/vuoden-sanapoiminnot/',
    type: 'data',
  },
  {
    name: 'React',
    license: 'MIT',
    copyright: 'Meta Platforms, Inc.',
    url: 'https://react.dev',
    type: 'library',
  },
  {
    name: 'React DOM',
    license: 'MIT',
    copyright: 'Meta Platforms, Inc.',
    url: 'https://react.dev',
    type: 'library',
  },
  {
    name: 'Vite',
    license: 'MIT',
    copyright: 'VoidZero Inc. and Vite contributors',
    url: 'https://vite.dev',
    type: 'tool',
  },
  {
    name: 'Tailwind CSS',
    license: 'MIT',
    copyright: 'Tailwind Labs, Inc.',
    url: 'https://tailwindcss.com',
    type: 'library',
  },
  {
    name: 'TanStack Query',
    license: 'MIT',
    copyright: 'Tanner Linsley',
    url: 'https://tanstack.com/query',
    type: 'library',
  },
  {
    name: 'Zustand',
    license: 'MIT',
    copyright: 'Paul Henschel',
    url: 'https://github.com/pmndrs/zustand',
    type: 'library',
  },
  {
    name: 'Hono',
    license: 'MIT',
    copyright: 'Yusuke Wada',
    url: 'https://hono.dev',
    type: 'library',
  },
  {
    name: 'Kysely',
    license: 'MIT',
    copyright: 'Sami Koskimäki',
    url: 'https://kysely.dev',
    type: 'library',
  },
  {
    name: 'better-sqlite3',
    license: 'MIT',
    copyright: 'Joshua Wise',
    url: 'https://github.com/WiseLibs/better-sqlite3',
    type: 'library',
  },
  {
    name: 'Zod',
    license: 'MIT',
    copyright: 'Colin McDonnell',
    url: 'https://zod.dev',
    type: 'library',
  },
  {
    name: 'libSQL (@libsql/client)',
    license: 'MIT',
    copyright: 'Turso',
    url: 'https://turso.tech',
    type: 'library',
  },
  {
    name: 'Lucide (lucide-react)',
    license: 'ISC',
    copyright: 'Lucide Contributors',
    url: 'https://lucide.dev',
    type: 'library',
  },
  {
    // Which ones are recolored or drawn for this app: OPEN_SOURCE_LICENSES.md
    name: 'Flat Color Icons (osin muokattu)',
    license: 'MIT',
    copyright: 'Icons8',
    url: 'https://github.com/icons8/flat-color-icons',
    type: 'data',
  },
  {
    name: 'Android-robotti (muokattu)',
    license: 'CC BY 3.0',
    copyright: 'Google LLC',
    url: 'https://developer.android.com/distribute/tools/promote/brand',
    type: 'data',
  },
  {
    name: 'Workbox',
    license: 'MIT',
    copyright: 'Google LLC',
    url: 'https://developer.chrome.com/docs/workbox',
    type: 'library',
  },
];
