/**
 * Product identity, from build-time env (see .env.example). White-label:
 * components read these values and never hard-code a name, tagline or logo.
 */
import defaultLogo from '@/assets/brand-logo.png'

const env = import.meta.env

const name = env.VITE_APP_NAME || 'iPAB SMS'

export const brand = {
  name,
  /** Short line under the name in the sidebar. */
  tagline: env.VITE_APP_TAGLINE || 'SMS Management Platform',
  /** First breadcrumb. */
  shortName: env.VITE_APP_SHORT_NAME || (env.VITE_APP_NAME ? name.split(/\s+/)[0] : 'iPAB SMS'),
  /**
   * The mark in the logo tile (sign-in, sidebar, loading). Shown in one colour on the
   * brand tile, so any logo with a transparent background works.
   */
  logo: env.VITE_APP_LOGO || defaultLogo,
}
