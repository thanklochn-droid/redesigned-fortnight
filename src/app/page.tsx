import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Wallet,
} from 'lucide-react'

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, branch_id')
    .eq('id', user?.id ?? '')
    .maybeSingle()

  const role: 'admin' | 'staff' = profile?.role === 'staff' ? 'staff' : 'admin'
  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  const today = new Date().toISOString().split('T')[0]

  const [{ data: branches }, { data: rooms }, { data: bookings }, { data: urgentTasks }] =
    await Promise.all([
      supabase.from('branches').select('id, name').order('name'),
      supabase.from('rooms').select('id, branch_id, status'),
      supabase.from('bookings').select('id, branch_id, room_id, check_in, check_out, status'),
      supabase
        .from('tasks')
        .select('id, title, branch_id, priority, status, due_date, branches(name)')
        .neq('status', 'done')
        .eq('priority', 'urgent')
        .order('created_at', { ascending: false })
        .limit(6),
    ])

  let todayIncome = 0
  let monthIncome = 0
  if (role === 'admin') {
    const monthStart = today.slice(0, 7) + '-01'
    const { data: txs } = await supabase
      .from('transactions')
      .select('type, amount, transaction_date')
      .gte('transaction_date', monthStart)

    if (txs) {
      for (const tx of txs) {
        if (tx.type === 'income') {
          monthIncome += tx.amount
          if (tx.transaction_date === today) todayIncome += tx.amount
        }
      }
    }
  }

  const branchList = branches?.length
    ? branches
    : [
        { id: '1', name: 'Du Thuyền Homestay' },
        { id: '2', name: 'An House Homestay' },
        { id: '3', name: 'Đường Lâm' },
      ]

  const formatVND = (n: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n)

  return (
    <AppShell role={role} fullName={fullName}>
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
          Hôm nay • {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
          Tổng quan 3 chi nhánh
        </h1>
      </div>

      {/* Admin Finance Summary */}
      {role === 'admin' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 sm:mb-8">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-[#475569]">Thu nhập hôm nay</p>
              <p className="text-2xl font-bold text-[#1E3A8A] mt-1">{formatVND(todayIncome)}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-[#475569]">Tổng thu tháng này</p>
              <p className="text-2xl font-bold text-[#A16207] mt-1">{formatVND(monthIncome)}</p>
            </div>
            <Link
              href="/finance"
              className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#1E3A8A] hover:bg-[#F1F5F9] flex items-center gap-1 transition-colors cursor-pointer"
            >
              Chi tiết <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* 3 Branch Status Cards */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">Tình trạng chi nhánh</h2>
          <Link
            href="/rooms"
            className="text-sm font-medium text-[#1E3A8A] hover:underline flex items-center gap-1 cursor-pointer"
          >
            Xem phòng <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branchList.map((branch) => {
            const bBookings = bookings?.filter((b) => b.branch_id === branch.id) ?? []
            const occupiedRoomIds = new Set(
              bBookings
                .filter((b) => b.status === 'checked_in' && b.room_id)
                .map((b) => b.room_id as string)
            )
            const bRooms = rooms?.filter((r) => r.branch_id === branch.id) ?? []
            const occupied = bRooms.filter((r) => occupiedRoomIds.has(r.id)).length
            const ready = bRooms.filter((r) => r.status === 'ready' && !occupiedRoomIds.has(r.id)).length
            const cleaning = bRooms.filter((r) => r.status === 'cleaning' && !occupiedRoomIds.has(r.id)).length
            const waiting = bRooms.filter((r) => r.status === 'waiting' && !occupiedRoomIds.has(r.id)).length

            const checkIns = bBookings.filter((b) => b.check_in === today).length
            const checkOuts = bBookings.filter((b) => b.check_out === today).length

            return (
              <div
                key={branch.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-5 hover:border-[#BFDBFE] transition-colors"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-base text-[#0F172A]">{branch.name}</h3>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#475569]">
                    {bRooms.length} phòng
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center mb-4">
                  <div className="p-2.5 rounded-xl bg-emerald-50">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-emerald-700">{ready}</p>
                    <p className="text-[11px] text-emerald-700">Sẵn sàng</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50">
                    <BedDouble className="w-4 h-4 text-[#1E3A8A] mx-auto mb-1" />
                    <p className="text-lg font-bold text-[#1E3A8A]">{occupied}</p>
                    <p className="text-[11px] text-[#1E3A8A]">Có khách</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50">
                    <Sparkles className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-amber-700">{cleaning}</p>
                    <p className="text-[11px] text-amber-700">Đang dọn</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-100">
                    <Clock className="w-4 h-4 text-slate-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-slate-700">{waiting}</p>
                    <p className="text-[11px] text-slate-600">Chờ dọn</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#475569]">
                  <span className="flex items-center gap-1.5">
                    <CalendarCheck className="w-3.5 h-3.5 text-[#1E3A8A]" />
                    Check-in: <strong className="text-[#0F172A]">{checkIns}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <BedDouble className="w-3.5 h-3.5 text-[#A16207]" />
                    Check-out: <strong className="text-[#0F172A]">{checkOuts}</strong>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Urgent Tasks */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#0F172A] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
            Việc gấp chưa xong
          </h2>
          <Link
            href="/tasks"
            className="text-sm font-medium text-[#1E3A8A] hover:underline flex items-center gap-1 cursor-pointer"
          >
            Tất cả công việc <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
          {urgentTasks && urgentTasks.length > 0 ? (
            urgentTasks.map((task: any) => (
              <div
                key={task.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm text-[#0F172A] truncate">{task.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {task.branches?.name || 'Chi nhánh'}
                    {task.due_date ? ` • Hạn: ${task.due_date}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-[#DC2626]">
                  Gấp
                </span>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-sm text-[#64748B]">
              Hiện tại không có việc gấp nào chưa hoàn thành.
            </div>
          )}
        </div>
      </section>
    </AppShell>
  )
}
