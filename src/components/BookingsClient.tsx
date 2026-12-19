'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CalendarCheck, Camera, Download, LogIn, LogOut, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react'
import { exportToCsv } from '@/lib/exportCsv'

interface Branch {
  id: string
  name: string
}

interface Room {
  id: string
  branch_id: string
  name: string
}

interface Booking {
  id: string
  branch_id: string
  room_id: string | null
  guest_name: string
  check_in: string
  check_out: string
  status: 'upcoming' | 'checked_in' | 'checked_out'
  notes: string | null
}

export function BookingsClient({
  initialBookings,
  branches,
  rooms,
}: {
  initialBookings: Booking[]
  branches: Branch[]
  rooms: Room[]
}) {
  const [bookings, setBookings] = useState<Booking[]>(initialBookings)
  const [selectedBranch, setSelectedBranch] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [branchId, setBranchId] = useState(branches[0]?.id || '')
  const [roomId, setRoomId] = useState('')
  const [checkIn, setCheckIn] = useState(new Date().toISOString().split('T')[0])
  const [checkOut, setCheckOut] = useState(new Date().toISOString().split('T')[0])
  const [notes, setNotes] = useState('')
  const [adding, setAdding] = useState(false)
  const [sheetResults, setSheetResults] = useState<
    {
      checkIn: string
      checkOut: string
      guestName: string
      phone: string
      room: string
      guestCount: string
      roomPrice: string
      deposit: string
      remaining: string
      notes: string
    }[]
  >([])
  const [sheetLoading, setSheetLoading] = useState(false)
  const [sheetSearched, setSheetSearched] = useState(false)
  const [checkinImages, setCheckinImages] = useState<Record<string, string>>({})
  const [checkinAmounts, setCheckinAmounts] = useState<Record<string, string>>({})
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const supabase = createClient()

  const branchRooms = rooms.filter((r) => r.branch_id === branchId)

  const filtered = bookings.filter((b) => {
    const matchBranch = selectedBranch === 'all' || b.branch_id === selectedBranch
    const q = searchQuery.trim().toLowerCase()
    const matchSearch =
      !q ||
      b.guest_name.toLowerCase().includes(q) ||
      (b.notes && b.notes.toLowerCase().includes(q))
    return matchBranch && matchSearch
  })

  const lookupSheet = async (query: string) => {
    const q = query.trim()
    if (!q) {
      setSheetResults([])
      return
    }
    setSheetLoading(true)
    setSheetSearched(true)
    try {
      const res = await fetch(`/api/sheet-lookup?q=${encodeURIComponent(q)}`)
      const json = await res.json()
      setSheetResults(json.results || [])
    } catch {
      setSheetResults([])
    }
    setSheetLoading(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const query = guestPhone.trim() || guestName.trim()
    if (query) {
      lookupSheet(query)
    }
    if ((!guestName.trim() && !guestPhone.trim()) || !branchId) return
    setAdding(true)

    const combinedNotes = [guestPhone.trim() ? `SĐT: ${guestPhone.trim()}` : '', notes.trim()]
      .filter(Boolean)
      .join(' • ')

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        guest_name: guestName.trim() || guestPhone.trim(),
        branch_id: branchId,
        room_id: roomId || null,
        check_in: checkIn,
        check_out: checkOut,
        notes: combinedNotes || null,
        status: 'upcoming',
      })
      .select()
      .single()

    if (!error && data) {
      setBookings((prev) => [data as Booking, ...prev])
      setGuestName('')
      setGuestPhone('')
      setNotes('')
    }
    setAdding(false)
  }

  const updateStatus = async (booking: Booking, nextStatus: Booking['status']) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === booking.id ? { ...b, status: nextStatus } : b))
    )
    await supabase.from('bookings').update({ status: nextStatus }).eq('id', booking.id)

    if (nextStatus === 'checked_in') {
      const amount = parseInt(checkinAmounts[booking.id] || '0', 10) || 0
      if (amount > 0) {
        await supabase.from('transactions').insert({
          branch_id: booking.branch_id,
          type: 'income',
          amount,
          category: 'Tiền phòng',
          description: `Check-in: ${booking.guest_name}`,
          transaction_date: new Date().toISOString().split('T')[0],
        })
        setCheckinAmounts((prev) => ({ ...prev, [booking.id]: '' }))
      }
    }

    // Tự động chuyển phòng sang Chờ dọn và tạo việc dọn phòng khi khách Check-out
    if (nextStatus === 'checked_out' && booking.room_id) {
      const roomName = rooms.find((r) => r.id === booking.room_id)?.name || ''
      await Promise.all([
        supabase
          .from('rooms')
          .update({ status: 'waiting', updated_at: new Date().toISOString() })
          .eq('id', booking.room_id),
        supabase.from('tasks').insert({
          branch_id: booking.branch_id,
          title: `Dọn phòng ${roomName}`.trim(),
          type: 'daily',
          priority: 'urgent',
          status: 'pending',
          due_date: new Date().toISOString().split('T')[0],
        }),
      ])
    }
  }

  const handleDelete = async (id: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== id))
    await supabase.from('bookings').delete().eq('id', id)
  }

  const statusLabel: Record<Booking['status'], { text: string; cls: string }> = {
    upcoming: { text: 'Sắp đến', cls: 'bg-blue-50 text-[#1E3A8A]' },
    checked_in: { text: 'Đang ở', cls: 'bg-emerald-50 text-emerald-700' },
    checked_out: { text: 'Đã trả phòng', cls: 'bg-slate-100 text-slate-600' },
  }

  return (
    <div className="space-y-6">
      {/* Add Booking Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="Tên khách hàng"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="tel"
          value={guestPhone}
          onChange={(e) => setGuestPhone(e.target.value)}
          placeholder="Số điện thoại"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <select
          value={branchId}
          onChange={(e) => {
            setBranchId(e.target.value)
            setRoomId('')
          }}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="">Chọn phòng (tùy chọn)</option>
          {branchRooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={checkIn}
          onChange={(e) => setCheckIn(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="date"
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <button
          type="submit"
          disabled={adding}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Check thông tin
        </button>
      </form>

      {/* Google Sheets Lookup Results */}
      {(sheetLoading || sheetSearched) && (
        <div className="bg-blue-50/60 border border-[#BFDBFE] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#1E3A8A]">
              Thông tin tra cứu từ Google Sheets{' '}
              {sheetLoading ? '(đang tải...)' : `(${sheetResults.length} kết quả)`}
            </p>
            <button
              type="button"
              onClick={() => {
                setSheetResults([])
                setSheetSearched(false)
              }}
              className="text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              Đóng
            </button>
          </div>
          {!sheetLoading && sheetResults.length === 0 && (
            <p className="text-xs text-[#475569]">
              Không tìm thấy khách hàng này trong tab Google Sheets đang kết nối.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sheetResults.map((r, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0F172A]">{r.guestName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1E3A8A] font-medium">
                    Phòng: {r.room || '—'}
                  </span>
                </div>
                <p className="text-[#475569]">
                  SĐT: <span className="font-medium text-[#0F172A]">{r.phone || '—'}</span> • SL khách:{' '}
                  <span className="font-medium text-[#0F172A]">{r.guestCount || '—'}</span>
                </p>
                <p className="text-[#475569]">
                  Ngày đến → đi: <span className="font-medium text-[#0F172A]">{r.checkIn} → {r.checkOut}</span>
                </p>
                <div className="pt-1 border-t border-[#F1F5F9] flex flex-wrap gap-x-4 gap-y-1">
                  <span>Tiền phòng: <strong>{r.roomPrice || '0'}</strong></span>
                  <span>Đã cọc: <strong>{r.deposit || '0'}</strong></span>
                  <span className="text-[#DC2626]">
                    Còn phải TT: <strong>{r.remaining || '0'}</strong>
                  </span>
                </div>
                {r.notes && <p className="text-[#64748B] italic">{r.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedBranch('all')}
            className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium cursor-pointer ${
              selectedBranch === 'all'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#475569]'
            }`}
          >
            Tất cả
          </button>
          {branches.map((b) => (
            <button
              key={b.id}
              onClick={() => setSelectedBranch(b.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium cursor-pointer ${
                selectedBranch === b.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#475569]'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc SĐT..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white border border-[#CBD5E1] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `lich-khach-${new Date().toISOString().split('T')[0]}.csv`,
                ['Khách hàng', 'Chi nhánh', 'Phòng', 'Check-in', 'Check-out', 'Trạng thái', 'Ghi chú / SĐT'],
                filtered.map((b) => [
                  b.guest_name,
                  branches.find((br) => br.id === b.branch_id)?.name || '',
                  rooms.find((r) => r.id === b.room_id)?.name || '',
                  b.check_in,
                  b.check_out,
                  statusLabel[b.status].text,
                  b.notes || '',
                ])
              )
            }
            className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* Bookings List Grouped by Day */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
          Chưa có lịch đặt phòng nào.
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(
            filtered.reduce<Record<string, Booking[]>>((acc, b) => {
              const key = b.check_in || 'Khác'
              if (!acc[key]) acc[key] = []
              acc[key].push(b)
              return acc
            }, {})
          ).map(([dateKey, dayBookings]) => (
            <div key={dateKey} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E3A8A]">
                  Ngày {dateKey.split('-').reverse().join('/')}
                </span>
                <span className="text-xs text-[#64748B]">{dayBookings.length} lượt</span>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {dayBookings.map((b) => {
                  const branchName = branches.find((br) => br.id === b.branch_id)?.name || ''
                  const roomName = rooms.find((r) => r.id === b.room_id)?.name
                  const st = statusLabel[b.status]

                  return (
                    <div
                      key={b.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <CalendarCheck className="w-4 h-4 text-[#1E3A8A]" />
                          <p className="font-semibold text-[#0F172A]">{b.guest_name}</p>
                          <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${st.cls}`}>
                            {st.text}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">
                          {branchName} {roomName ? `• ${roomName}` : ''} • {b.check_in} → {b.check_out}
                          {b.notes ? ` • ${b.notes}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {checkinImages[b.id] && (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(checkinImages[b.id])}
                            className="w-8 h-8 rounded-lg overflow-hidden border border-[#CBD5E1] cursor-pointer"
                            title="Xem ảnh check-in"
                          >
                            <img
                              src={checkinImages[b.id]}
                              alt="Ảnh check-in"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}
                        <label
                          className="min-h-[36px] px-2.5 rounded-xl border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1 cursor-pointer"
                          title="Chụp ảnh hoặc chọn từ thư mục ảnh"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Ảnh
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (!file) return
                              const reader = new FileReader()
                              reader.onload = (ev) => {
                                const img = new Image()
                                img.onload = () => {
                                  const maxW = 800
                                  const scale = img.width > maxW ? maxW / img.width : 1
                                  const canvas = document.createElement('canvas')
                                  canvas.width = img.width * scale
                                  canvas.height = img.height * scale
                                  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
                                  setCheckinImages((prev) => ({
                                    ...prev,
                                    [b.id]: canvas.toDataURL('image/jpeg', 0.7),
                                  }))
                                }
                                img.src = ev.target?.result as string
                              }
                              reader.readAsDataURL(file)
                            }}
                          />
                        </label>
                        {b.status === 'upcoming' && (
                          <>
                            <input
                              type="number"
                              min="0"
                              value={checkinAmounts[b.id] ?? ''}
                              onChange={(e) =>
                                setCheckinAmounts((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              placeholder="Số tiền thu (đ)"
                              className="w-28 min-h-[36px] px-2.5 rounded-xl border border-[#CBD5E1] text-xs"
                            />
                            <button
                              onClick={() => updateStatus(b, 'checked_in')}
                              className="min-h-[40px] px-3 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              Check-in
                            </button>
                          </>
                        )}
                        {b.status === 'checked_in' && (
                          <>
                            <input
                              type="number"
                              min="0"
                              value={checkinAmounts[b.id] ?? ''}
                              onChange={(e) =>
                                setCheckinAmounts((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              placeholder="Tiền phòng (đ)"
                              className="w-28 min-h-[36px] px-2.5 rounded-xl border border-[#CBD5E1] text-xs"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const amount = parseInt(checkinAmounts[b.id] || '0', 10) || 0
                                if (amount <= 0) return
                                await supabase.from('transactions').insert({
                                  branch_id: b.branch_id,
                                  type: 'income',
                                  amount,
                                  category: 'Tiền phòng',
                                  description: `Tiền phòng: ${b.guest_name}`,
                                  transaction_date: new Date().toISOString().split('T')[0],
                                })
                                setCheckinAmounts((prev) => ({ ...prev, [b.id]: '' }))
                              }}
                              className="min-h-[36px] px-2.5 rounded-xl bg-blue-50 text-[#1E3A8A] hover:bg-blue-100 text-xs font-medium cursor-pointer"
                            >
                              Ghi Thu
                            </button>
                            <button
                              onClick={() => updateStatus(b, 'checked_out')}
                              className="min-h-[40px] px-3 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              Check-out (Báo dọn)
                            </button>
                          </>
                        )}
                        {b.status === 'checked_out' && (
                          <button
                            onClick={() => updateStatus(b, 'upcoming')}
                            className="min-h-[40px] px-3 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Đổi trạng thái
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(b.id)}
                          aria-label="Xóa lịch"
                          className="min-h-[40px] px-3 rounded-xl bg-red-50 text-[#DC2626] hover:bg-red-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Xóa
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="relative max-w-lg w-full bg-white rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={previewImage} alt="Ảnh check-in phòng" className="w-full h-auto" />
          </div>
        </div>
      )}
    </div>
  )
}
