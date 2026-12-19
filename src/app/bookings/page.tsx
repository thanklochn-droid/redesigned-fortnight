import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import { BookingsClient } from '@/components/BookingsClient'

export default async function BookingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user?.id ?? '')
    .maybeSingle()

  const role: 'admin' | 'staff' = profile?.role === 'staff' ? 'staff' : 'admin'
  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  const [{ data: branches }, { data: rooms }, { data: bookings }] = await Promise.all([
    supabase.from('branches').select('id, name').order('name'),
    supabase.from('rooms').select('id, branch_id, name').order('name'),
    supabase.from('bookings').select('*').order('check_in', { ascending: false }),
  ])

  return (
    <AppShell role={role} fullName={fullName}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A]">Lịch Check-in / Check-out</h1>
        <p className="text-sm text-[#475569] mt-1">
          Khi bấm Check-out, phòng tương ứng sẽ tự động chuyển sang trạng thái Chờ dọn.
        </p>
      </div>
      <BookingsClient
        initialBookings={bookings ?? []}
        branches={branches ?? []}
        rooms={rooms ?? []}
      />
    </AppShell>
  )
}
