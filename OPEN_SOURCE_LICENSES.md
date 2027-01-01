# Open Source & Open Data Licenses

Sanakenno incorporates open-source software libraries, build tooling, and open language datasets. This document provides attribution and licensing details for all third-party works used across the project.

---

## 1. Open Language Datasets

### Kotus — Nykysuomen sanalista

- **Author / Source:** Kotimaisten kielten keskus (Kotus / Institute for the Languages of Finland)
- **License:** Creative Commons Nimeä 4.0 Kansainvälinen (CC BY 4.0)
- **URL:** [https://www.kotus.fi](https://kotus.fi/sanakirjat/kielitoimiston-sanakirja/nykysuomen-sana-aineistot/nykysuomen-sanalista)
- **Attribution Statement:**  
  Sanakennon sanasto pohjautuu Kotimaisten kielten keskuksen (Kotus) julkaisemaan Nykysuomen sanalistaan (2024), jota käytetään Creative Commons Nimeä 4.0 Kansainvälinen -lisenssillä (CC BY 4.0). Alkuperäisaineistosta on Sanakennon pelisääntöjen mukaisesti suodatettu etu- ja jälkiliitteet sekä alle 4-kirjaimiset sanat.

### Kotus — Vuoden sanapoiminnot (2010–2026)

- **Author / Source:** Kotimaisten kielten keskus (Kielitoimiston sanakirjan toimitus)
- **License:** Lähdeviite (ei erillistä koneluettavaa CC-lisenssiä julkaistu; käytössä vain yksisanaiset hakusanat ilman selitystekstejä)
- **URL:** [https://kotus.fi/ajankohtaista/vuoden-sanapoiminnot/](https://kotus.fi/ajankohtaista/vuoden-sanapoiminnot/)
- **Attribution Statement:**  
  Tukijoiden lisäsanalista pohjautuu Kotimaisten kielten keskuksen julkaisemiin Vuoden sanapoiminnot -koosteisiin vuosilta 2010–2026 (sekä koontijulkaisuun 2010–2025). Mukana on vain pelisääntöihin sopivia yksisanaisia hakusanoja, jotka eivät jo kuulu Nykysuomen sanalistaan; alkuperäiset selitystekstit eivät ole mukana.

---

## 2. Production Runtime & Shared Libraries

| Component | License | Copyright Holder / Author | Link |
| :--- | :--- | :--- | :--- |
| **React** | MIT | Meta Platforms, Inc. | [react.dev](https://react.dev) |
| **React DOM** | MIT | Meta Platforms, Inc. | [react.dev](https://react.dev) |
| **TanStack Query** | MIT | Tanner Linsley | [tanstack.com/query](https://tanstack.com/query) |
| **Zustand** | MIT | Paul Henschel | [github.com/pmndrs/zustand](https://github.com/pmndrs/zustand) |
| **Hono** (`hono`, `@hono/node-server`, `@hono/zod-validator`) | MIT | Yusuke Wada | [hono.dev](https://hono.dev) |
| **Kysely** | MIT | Sami Koskimäki | [kysely.dev](https://kysely.dev) |
| **libSQL (`@libsql/client`)** | MIT | Turso | [turso.tech](https://turso.tech) |
| **better-sqlite3** | MIT | Joshua Wise | [github.com/WiseLibs/better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| **Zod** | MIT | Colin McDonnell | [zod.dev](https://zod.dev) |
| **Lucide** (`lucide-react`) | ISC | Lucide Contributors | [lucide.dev](https://lucide.dev) |
| **Flat Color Icons** (`packages/web/src/assets/flat-color/`, as packaged by [Iconify](https://github.com/iconify/icon-sets); `alphabetical-sorting-az`, `approval`, `calendar`, `diploma-2`, `flash-on`, `planner`, `positive-dynamic`, `puzzle`, `rating`, `ruler`, `rules` and `settings` are recolored, the medals are made for this app from the disc and star of `rating`, and `bar-chart`, `clock`, `full-comb`, `heart`, `keyboard`, `license`, `open-book`, `palette`, `sparkles`, `support` and `web-page` are drawn for it) | MIT | Icons8 | [github.com/icons8/flat-color-icons](https://github.com/icons8/flat-color-icons) |
| **Android robot** (`packages/web/src/assets/android-head.svg`, modified to a single colour) | CC BY 3.0 | Google LLC | [Android brand guidelines](https://developer.android.com/distribute/tools/promote/brand) |

The Android robot is reproduced or modified from work created and shared by Google and used according to terms described in the [Creative Commons](https://creativecommons.org/licenses/by/3.0/) 3.0 Attribution License.

---

## 3. Infrastructure, Build & PWA Tooling

| Component | License | Copyright Holder / Author | Link |
| :--- | :--- | :--- | :--- |
| **Vite** | MIT | VoidZero Inc. and Vite contributors | [vite.dev](https://vite.dev) |
| **Tailwind CSS** | MIT | Tailwind Labs, Inc. | [tailwindcss.com](https://tailwindcss.com) |
| **Workbox** / `vite-plugin-pwa` | MIT | Google LLC / Antfu | [developer.chrome.com/docs/workbox](https://developer.chrome.com/docs/workbox) |

---

## 4. License Texts

### Creative Commons Attribution 4.0 International (CC BY 4.0)

You are free to:
- **Share** — copy and redistribute the material in any medium or format.
- **Adapt** — remix, transform, and build upon the material for any purpose, even commercially.

Under the following terms:
- **Attribution** — You must give appropriate credit, provide a link to the license, and indicate if changes were made.
- **No additional restrictions** — You may not apply legal terms or technological measures that legally restrict others from doing anything the license permits.

Full license text: [https://creativecommons.org/licenses/by/4.0/legalcode](https://creativecommons.org/licenses/by/4.0/legalcode)

---

### The MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

### Apache License, Version 2.0

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at [http://www.apache.org/licenses/LICENSE-2.0](http://www.apache.org/licenses/LICENSE-2.0).

---

### The ISC License

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
