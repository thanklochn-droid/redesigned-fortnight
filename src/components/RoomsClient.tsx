'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CheckCircle2, Clock, Plus, Sparkles } from 'lucide-react'

interface Branch {
  id: string
  name: string
}

interface Room {
  id: string
  branch_id: string
  name: string
  status: 'waiting' | 'cleaning' | 'ready'
}

interface ActiveBooking {
  id: string
  room_id: string | null
  guest_name: string
  check_in: string
  check_out: string
  status: 'upcoming' | 'checked_in' | 'checked_out'
}

export function RoomsClient({
  initialRooms,
  branches,
  activeBookings = [],
}: {
  initialRooms: Room[]
  branches: Branch[]
  activeBookings?: ActiveBooking[]
}) {
  const [rooms, setRooms] = useState<Room[]>(initialRooms)
  const [selectedBranch, setSelectedBranch] = useState<string>('all')
  const [newRoomName, setNewRoomName] = useState('')
  const [newRoomBranch, setNewRoomBranch] = useState(branches[0]?.id || '')
  const [adding, setAdding] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const supabase = createClient()

  const filtered =
    selectedBranch === 'all'
      ? rooms
      : rooms.filter((r) => r.branch_id === selectedBranch)

  const cycleStatus = async (room: Room) => {
    const nextMap: Record<Room['status'], Room['status']> = {
      waiting: 'cleaning',
      cleaning: 'ready',
      ready: 'waiting',
    }
    const nextStatus = nextMap[room.status]

    setRooms((prev) =>
      prev.map((r) => (r.id === room.id ? { ...r, status: nextStatus } : r))
    )

    await supabase
      .from('rooms')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', room.id)
  }

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (!newRoomName.trim()) {
      setErrorMsg('Vui lòng nhập tên phòng.')
      return
    }
    if (!newRoomBranch) {
      setErrorMsg('Chưa có chi nhánh nào. Hãy kiểm tra lại bảng branches trên Supabase.')
      return
    }
    setAdding(true)

    const { data, error } = await supabase
      .from('rooms')
      .insert({
        name: newRoomName.trim(),
        branch_id: newRoomBranch,
        status: 'ready',
      })
      .select()
      .single()

    if (error) {
      setErrorMsg(`Lỗi: ${error.message}`)
    } else if (data) {
      setRooms((prev) => [...prev, data as Room])
      setNewRoomName('')
    }
    setAdding(false)
  }

  const statusConfig = {
    ready: {
      label: 'Sẵn sàng',
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: CheckCircle2,
    },
    cleaning: {
      label: 'Đang dọn',
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      icon: Sparkles,
    },
    waiting: {
      label: 'Chờ dọn',
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: Clock,
    },
  }

  return (
    <div className="space-y-6">
      {/* Filter + Add Room */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedBranch('all')}
            className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              selectedBranch === 'all'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            Tất cả
          </button>
          {branches.map((b) => (
            <button
              key={b.id}
              onClick={() => setSelectedBranch(b.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                selectedBranch === b.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddRoom} className="flex gap-2">
          <select
            value={newRoomBranch}
            onChange={(e) => setNewRoomBranch(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#0F172A]"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            placeholder="Tên phòng (vd: P101)"
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#0F172A] w-36 sm:w-44"
          />
          <button
            type="submit"
            disabled={adding}
            className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            Thêm
          </button>
        </form>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      {/* Room Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
          Chưa có phòng nào. Hãy thêm phòng đầu tiên ở phía trên.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((room) => {
            const cfg = statusConfig[room.status]
            const Icon = cfg.icon
            const branchName =
              branches.find((b) => b.id === room.branch_id)?.name || ''
            const roomBooking =
              activeBookings.find((b) => b.room_id === room.id && b.status === 'checked_in') ||
              activeBookings.find((b) => b.room_id === room.id && b.status === 'upcoming')

            return (
              <div
                key={room.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-5 hover:border-[#BFDBFE] transition-all flex flex-col justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => cycleStatus(room)}
                  className="text-left flex items-center justify-between gap-4 cursor-pointer w-full"
                >
                  <div>
                    <p className="text-xs text-[#64748B]">{branchName}</p>
                    <p className="text-lg font-bold text-[#0F172A] mt-0.5">{room.name}</p>
                    {roomBooking ? (
                      <p className="text-xs font-medium text-[#1E3A8A] mt-1">
                        {roomBooking.status === 'checked_in' ? 'Đang ở: ' : 'Sắp đến: '}
                        {roomBooking.guest_name} ({roomBooking.check_in} → {roomBooking.check_out})
                      </p>
                    ) : (
                      <p className="text-xs text-[#94A3B8] mt-1">Chạm để đổi trạng thái</p>
                    )}
                  </div>
                  {roomBooking?.status === 'checked_in' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border bg-blue-50 text-[#1E3A8A] border-blue-200 shrink-0">
                      Đang có khách
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border shrink-0 ${cfg.bg}`}
                    >
                      <Icon className="w-4 h-4" />
                      {cfg.label}
                    </span>
                  )}
                </button>

              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
