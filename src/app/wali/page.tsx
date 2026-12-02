import { redirect } from 'next/navigation';
import { getCurrentUserContext } from '@/lib/auth/rbac';
import { WaliPortalClient } from '@/components/wali/WaliPortalClient';

export default async function WaliPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect('/login?next=/wali');
  if (!['WALI', 'ADMIN'].includes(ctx.profile.role)) {
    redirect('/guru');
  }

  return <WaliPortalClient user={ctx.profile} />;
}
