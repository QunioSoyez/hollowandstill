export const SITE_NAME = 'Hollow & Still';
export const SITE_URL = 'https://hollowandstill.store';
export const SITE_TAGLINE = 'Moonshine stories and history from Wilkes County, NC';
export const CONTACT_EMAIL = 'help@hollowandstill.store';
/** The store is its own site (private repo hollowandstill-store). */
export const STORE_URL = 'https://shop.hollowandstill.store/';

export type NavItem = { label: string; href: string };

/** Big buttons around the logo on the home page, in this order. */
export const MAIN_NAV: NavItem[] = [
  { label: 'Stories', href: '/stories/' },
  { label: 'History', href: '/history/' },
  { label: 'The Still', href: '/still/' },
  { label: 'Store', href: STORE_URL },
];

/** Small text links at the bottom of every page. */
export const FOOTER_NAV: NavItem[] = [
  { label: 'About', href: '/about/' },
  { label: 'Help', href: '/help/' },
];
