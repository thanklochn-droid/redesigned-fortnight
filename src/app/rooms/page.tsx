import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import { RoomsClient } from '@/components/RoomsClient'

export default async function RoomsPage() {
  const supabase = await createClient()
  const [
    {
      data: { user },
    },
    { data: branches },
    { data: rooms },
    { data: activeBookings },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('branches').select('id, name').order('name'),
    supabase.from('rooms').select('id, branch_id, name, status').order('name'),
    supabase
      .from('bookings')
      .select('id, room_id, guest_name, check_in, check_out, status')
      .in('status', ['checked_in', 'upcoming']),
  ])

  const { data: profile } = user
    ? await supabase.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
    : { data: null }

  const role: 'admin' | 'staff' = profile?.role === 'staff' ? 'staff' : 'admin'
  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  return (
    <AppShell role={role} fullName={fullName}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A]">Phòng & Lịch dọn phòng</h1>
        <p className="text-sm text-[#475569] mt-1">
          Chạm vào từng phòng để chuyển nhanh: Chờ dọn → Đang dọn → Sẵn sàng
        </p>
      </div>
      <RoomsClient
        initialRooms={rooms ?? []}
        branches={branches ?? []}
        activeBookings={activeBookings ?? []}
      />
    </AppShell>
  )
}
