import { redirect } from 'next/navigation';
import { getCurrentUserContext } from '@/lib/auth/rbac';
import { AdminPortalClient } from '@/components/admin/AdminPortalClient';

export default async function AdminPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect('/login?next=/admin');
  if (ctx.profile.role !== 'ADMIN') {
    redirect(ctx.profile.role === 'GURU' ? '/guru' : '/wali');
  }

  return <AdminPortalClient user={ctx.profile} />;
}
