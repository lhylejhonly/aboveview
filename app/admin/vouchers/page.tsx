import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminSettings } from '@/components/admin/AdminSettings';
import { WelcomeOfferToggle } from '@/components/admin/WelcomeOfferToggle';

export default function VouchersPage() {
  return <AdminLayout title="Vouchers" description="Create and manage customer discount vouchers"><WelcomeOfferToggle /><AdminSettings mode="voucher" /></AdminLayout>;
}
