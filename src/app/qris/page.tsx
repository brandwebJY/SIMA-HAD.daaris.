import { redirect } from 'next/navigation';
import { getCurrentUserContext } from '@/lib/auth/rbac';
import { QrisHostClient } from '@/components/qris/QrisHostClient';

export default async function QrisHostPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect('/login?next=/qris');
  if (!['ADMIN', 'GURU'].includes(ctx.profile.role)) {
    redirect('/wali');
  }

  return <QrisHostClient user={ctx.profile} />;
}
