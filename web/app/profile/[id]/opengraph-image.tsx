import { profileCard } from '../../../lib/profileCard';

export const alt = 'A Chess Snap profile: puzzle rating, day streak and screenshot challenges solved';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The link preview of a shared profile, so a profile link posted on Facebook shows the card. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  return profileCard((await params).id, size.width, size.height);
}
