/**
 * The newspaper's own social accounts, shown as icons in the footer.
 *
 * One place to edit: change a `href` here and every icon follows. A network
 * whose `href` is empty is hidden rather than linking nowhere.
 */
export type SocialNetwork = 'facebook' | 'x' | 'telegram' | 'instagram' | 'youtube';

export interface SocialLink {
  network: SocialNetwork;
  label: string;
  href: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  { network: 'facebook', label: 'فيسبوك', href: 'https://www.facebook.com/share/1dCK3DMxM4/' },
  { network: 'instagram', label: 'إنستغرام', href: 'https://www.instagram.com/altelegraph/' },
  { network: 'x', label: 'إكس', href: 'https://x.com/altelegraphmag' },
  { network: 'telegram', label: 'تيليغرام', href: 'https://t.me/+iaUnMwbIbMQyN2My' },
];
