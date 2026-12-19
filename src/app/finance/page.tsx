import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import { FinanceClient } from '@/components/FinanceClient'

export default async function FinancePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user?.id ?? '')
    .maybeSingle()

  if (profile?.role === 'staff') {
    redirect('/')
  }

  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  const [{ data: branches }, { data: transactions }] = await Promise.all([
    supabase.from('branches').select('id, name').order('name'),
    supabase.from('transactions').select('*').order('transaction_date', { ascending: false }),
  ])

  return (
    <AppShell role="admin" fullName={fullName}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A]">Thu chi & Tổng thu nhập</h1>
        <p className="text-sm text-[#475569] mt-1">
          Chỉ tài khoản Chủ homestay mới có quyền xem và thao tác mục này.
        </p>
      </div>
      <FinanceClient
        initialTransactions={transactions ?? []}
        branches={branches ?? []}
      />
    </AppShell>
  )
}
