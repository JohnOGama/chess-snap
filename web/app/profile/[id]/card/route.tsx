import { profileCard } from '../../../../lib/profileCard';

/** GET /profile/<id>/card: the square card for a Facebook post ("Facebook card" on your profile). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return profileCard((await params).id, 1080, 1080);
}
