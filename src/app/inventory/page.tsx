import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import { InventoryClient } from '@/components/InventoryClient'

export default async function InventoryPage() {
  const supabase = await createClient()
  const [
    {
      data: { user },
    },
    { data: branches },
    { data: items, error },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('branches').select('id, name').order('name'),
    supabase.from('inventory_items').select('*').order('name'),
  ])

  const { data: profile } = user
    ? await supabase.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
    : { data: null }

  const role: 'admin' | 'staff' = profile?.role === 'staff' ? 'staff' : 'admin'
  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  return (
    <AppShell role={role} fullName={fullName}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A]">Quản Lý Kho</h1>
        <p className="text-sm text-[#475569] mt-1">
          Nhập hàng mua vào, trừ hàng khi bán/sử dụng và đối chiếu tồn kho thực tế.
        </p>
      </div>
      <InventoryClient
        initialItems={items ?? []}
        branches={branches ?? []}
        tableMissing={Boolean(error)}
      />
    </AppShell>
  )
}
