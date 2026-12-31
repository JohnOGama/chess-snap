import { shareUrl } from './progress';

/**
 * Shares a link: the phone or system share sheet when there is one, else the clipboard.
 * Returns true when the link was copied, so the button can say "Link copied".
 */
export async function shareLink(url: string, title: string): Promise<boolean> {
  if (navigator.share) {
    await navigator.share({ title, url }).catch(() => {});
    return false;
  }
  await navigator.clipboard.writeText(url);
  return true;
}

/** Shares a position as a /p link. */
export const sharePosition = (fen: string, title = 'Chess Snap puzzle') => shareLink(shareUrl(location.origin, fen), title);
