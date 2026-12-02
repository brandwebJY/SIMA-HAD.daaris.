import { redirect } from 'next/navigation';
import { getCurrentUserContext } from '@/lib/auth/rbac';
import { GuruPortalClient } from '@/components/guru/GuruPortalClient';

export default async function GuruPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect('/login?next=/guru');
  if (!['GURU', 'ADMIN'].includes(ctx.profile.role)) {
    redirect('/wali');
  }

  return <GuruPortalClient user={ctx.profile} />;
}
