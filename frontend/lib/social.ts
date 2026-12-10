/**
 * The newspaper's own social accounts, shown as icons in the footer.
 *
 * One place to edit: change a `href` here and every icon follows. A network
 * whose `href` is empty is hidden rather than linking nowhere.
 *
 * TODO: the URLs below are placeholders until the real account links arrive.
 */
export type SocialNetwork = 'facebook' | 'x' | 'telegram' | 'instagram' | 'youtube';

export interface SocialLink {
  network: SocialNetwork;
  label: string;
  href: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  { network: 'facebook', label: 'فيسبوك', href: 'https://facebook.com/altilgraf' },
  { network: 'x', label: 'إكس', href: 'https://x.com/altilgraf' },
  { network: 'telegram', label: 'تيليغرام', href: 'https://t.me/altilgraf' },
  { network: 'instagram', label: 'إنستغرام', href: 'https://instagram.com/altilgraf' },
  { network: 'youtube', label: 'يوتيوب', href: 'https://youtube.com/@altilgraf' },
];
