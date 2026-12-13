/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the Laravel backend when it is not the same as the app's. Empty in development (Vite proxies /api). */
  readonly VITE_API_BASE_URL?: string
  /** Product name shown on the sign-in screen and browser tab. */
  readonly VITE_APP_NAME?: string
  /** Line under the product name in the sidebar, e.g. "SMS Management Platform". */
  readonly VITE_APP_TAGLINE?: string
  /** First breadcrumb; defaults to the first word of VITE_APP_NAME. */
  readonly VITE_APP_SHORT_NAME?: string
  /** URL of the logo mark (transparent background); defaults to the bundled iPAB mark. */
  readonly VITE_APP_LOGO?: string
  /** Address of the classic (Blade) app for links to pages not rebuilt yet; empty when it shares this origin. */
  readonly VITE_CLASSIC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
