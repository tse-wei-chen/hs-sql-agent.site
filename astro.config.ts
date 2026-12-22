import {
  defineConfig,
  envField,
  fontProviders,
  svgoOptimizer,
} from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { unified } from "@astrojs/markdown-remark";
import remarkToc from "remark-toc";
import remarkCollapse from "remark-collapse";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import config from "./astro-paper.config";

const i18n = config.features?.internationalization;
const defaultLocale = config.site.lang ?? "en";
const i18nLocales = i18n?.enabled ? i18n.locales : [defaultLocale];

export default defineConfig({
  site: config.site.url,
  trailingSlash: "always",
  build: { format: "directory" },
  integrations: [
    mdx(),
    sitemap({
      // Historical/version-pinned docs remain available to users, but the
      // evergreen routes are the search authority. Keep duplicate versioned
      // URLs out of the sitemap so crawl budget and signals stay concentrated.
      filter: page => {
        const pathname = new URL(page).pathname;
        const normalizedPath = pathname.replace(/\/+$/, "") || "/";
        const isVersionedDocs = /\/docs\/\d+\.\d+\.\d+(?:\/|$)/.test(pathname);
        const isSearchPage =
          normalizedPath === "/search" ||
          i18nLocales.some(
            locale =>
              locale !== defaultLocale && normalizedPath === `/${locale}/search`
          );

        return !isVersionedDocs && !isSearchPage;
      },
    }),
  ],
  i18n: {
    locales: [...i18nLocales],
    defaultLocale,
    routing: {
      prefixDefaultLocale: false,
      redirectToDefaultLocale: false,
    },
  },
  prefetch: {
    prefetchAll: false,
  },
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkToc,
        [remarkCollapse, { test: "Table of contents" }],
      ],
      rehypePlugins: [rehypeCallouts],
    }),
    shikiConfig: {
      themes: { light: "min-light", dark: "night-owl" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: { plugins: [tailwindcss()] },
  fonts: [
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.google(),
      fallbacks: ["system-ui", "sans-serif"],
      weights: [400, 500, 600, 700],
      styles: ["normal"],
      formats: ["woff2", "woff"],
    },
    {
      name: "Google Sans Code",
      cssVariable: "--font-google-sans-code",
      provider: fontProviders.google(),
      fallbacks: ["monospace"],
      weights: [400, 500, 600, 700],
      styles: ["normal"],
      formats: ["woff2", "woff"],
    },
  ],
  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
  experimental: { svgOptimizer: svgoOptimizer() },
});
