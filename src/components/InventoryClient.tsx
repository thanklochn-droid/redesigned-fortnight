'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AlertTriangle, Camera, Download, History, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { exportToCsv } from '@/lib/exportCsv'

interface Branch {
  id: string
  name: string
}

interface InventoryItem {
  id: string
  branch_id: string
  name: string
  unit: string
  quantity: number
  actual_quantity: number | null
  updated_at?: string | null
}

export function InventoryClient({
  initialItems,
  branches,
  tableMissing,
}: {
  initialItems: InventoryItem[]
  branches: Branch[]
  tableMissing?: boolean
}) {
  const [items, setItems] = useState<InventoryItem[]>(initialItems)
  const [selectedBranch, setSelectedBranch] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('chai')
  const [quantity, setQuantity] = useState('')
  const [importPrice, setImportPrice] = useState('')
  const [sellPrice, setSellPrice] = useState('')
  const [branchId, setBranchId] = useState(branches[0]?.id || '')
  const [adding, setAdding] = useState(false)
  const [sellPrices, setSellPrices] = useState<Record<string, number>>({})
  const [receiptImages, setReceiptImages] = useState<Record<string, string>>({})
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [actualInputs, setActualInputs] = useState<Record<string, string>>({})
  const [lastActions, setLastActions] = useState<Record<string, string>>({})
  const [showHistory, setShowHistory] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyRows, setHistoryRows] = useState<
    { id: string; branch_id: string; amount: number; description: string | null; transaction_date: string }[]
  >([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDesc, setEditDesc] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const supabase = createClient()

  const loadImportHistory = async () => {
    setShowHistory(true)
    setHistoryLoading(true)
    const { data } = await supabase
      .from('transactions')
      .select('id, branch_id, amount, description, transaction_date')
      .eq('category', 'Nhập kho')
      .order('transaction_date', { ascending: false })
      .limit(50)
    setHistoryRows(data ?? [])
    setHistoryLoading(false)
  }

  const saveHistoryEdit = async (id: string) => {
    const amt = parseInt(editAmount, 10) || 0
    setHistoryRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, description: editDesc, amount: amt } : r))
    )
    setEditingId(null)
    await supabase.from('transactions').update({ description: editDesc, amount: amt }).eq('id', id)
  }

  const deleteHistoryRow = async (id: string) => {
    if (!window.confirm('Xóa lịch sử nhập kho này?')) return
    setHistoryRows((prev) => prev.filter((r) => r.id !== id))
    await supabase.from('transactions').delete().eq('id', id)
  }

  const compressImage = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (ev) => {
        const img = new Image()
        img.onload = () => {
          const maxW = 800
          const scale = img.width > maxW ? maxW / img.width : 1
          const canvas = document.createElement('canvas')
          canvas.width = img.width * scale
          canvas.height = img.height * scale
          const ctx = canvas.getContext('2d')
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL('image/jpeg', 0.7))
        }
        img.src = ev.target?.result as string
      }
      reader.readAsDataURL(file)
    })

  const handleReceiptUpload = async (itemId: string, file: File | undefined) => {
    if (!file) return
    const dataUrl = await compressImage(file)
    setReceiptImages((prev) => ({ ...prev, [itemId]: dataUrl }))
  }

  const filtered = items.filter((item) => {
    const matchBranch = selectedBranch === 'all' || item.branch_id === selectedBranch
    const q = searchQuery.trim().toLowerCase()
    const matchSearch = !q || item.name.toLowerCase().includes(q)
    return matchBranch && matchSearch
  })

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !branchId) return
    setAdding(true)

    const initQty = parseInt(quantity || '0', 10) || 0
    const importNum = parseInt(importPrice || '0', 10) || 0
    const sellNum = parseInt(sellPrice || '0', 10) || 0
    const { data, error } = await supabase
      .from('inventory_items')
      .insert({
        branch_id: branchId,
        name: name.trim(),
        unit: unit.trim() || 'cái',
        quantity: initQty,
      })
      .select()
      .single()

    if (!error && data) {
      const created = data as InventoryItem
      setItems((prev) => [...prev, created])
      if (sellNum > 0) {
        setSellPrices((prev) => ({ ...prev, [created.id]: sellNum }))
      }
      if (importNum > 0 && initQty > 0) {
        await supabase.from('transactions').insert({
          branch_id: branchId,
          type: 'expense',
          amount: importNum * initQty,
          category: 'Nhập kho',
          description: `Nhập ${initQty} ${created.unit} ${created.name}`,
          transaction_date: new Date().toISOString().split('T')[0],
        })
      }
      setName('')
      setQuantity('')
      setImportPrice('')
      setSellPrice('')
    }
    setAdding(false)
  }

  const formatDateTime = (iso?: string | null) => {
    const d = iso ? new Date(iso) : new Date()
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const adjustStock = async (item: InventoryItem, sign: 1 | -1) => {
    const price = sellPrices[item.id] || 0
    const nextQty = Math.max(0, item.quantity + sign)
    const nowIso = new Date().toISOString()
    const timeStr = formatDateTime(nowIso)
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, quantity: nextQty, updated_at: nowIso } : i))
    )
    setLastActions((prev) => ({
      ...prev,
      [item.id]: `${sign > 0 ? 'Nhập +1' : 'Bán -1'} ${item.unit} • ${timeStr}${
        price > 0 ? ` • Thu chi: ${price.toLocaleString('vi-VN')}đ` : ''
      }`,
    }))

    await supabase
      .from('inventory_items')
      .update({ quantity: nextQty, updated_at: new Date().toISOString() })
      .eq('id', item.id)

    if (price > 0) {
      await supabase.from('transactions').insert({
        branch_id: item.branch_id,
        type: sign > 0 ? 'expense' : 'income',
        amount: price,
        category: sign > 0 ? 'Nhập kho' : 'Bán hàng kho',
        description: `${sign > 0 ? 'Nhập' : 'Bán'} 1 ${item.unit} ${item.name}`,
        transaction_date: new Date().toISOString().split('T')[0],
      })
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa mặt hàng này khỏi kho?')) return
    setItems((prev) => prev.filter((i) => i.id !== id))
    await supabase.from('inventory_items').delete().eq('id', id)
  }

  const saveActualCheck = async (item: InventoryItem) => {
    const raw = actualInputs[item.id]
    if (raw === undefined || raw === '') return
    const actual = parseInt(raw, 10)
    if (Number.isNaN(actual) || actual < 0) return

    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, actual_quantity: actual } : i))
    )
    await supabase
      .from('inventory_items')
      .update({ actual_quantity: actual, updated_at: new Date().toISOString() })
      .eq('id', item.id)
  }

  return (
    <div className="space-y-6">
      {tableMissing && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          Bảng <code>inventory_items</code> chưa được tạo trên Supabase. Hãy chạy câu lệnh SQL tạo bảng để lưu dữ liệu kho nhé!
        </div>
      )}

      {/* Add New Item Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tên mặt hàng (vd: Nước suối)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <select
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Đơn vị (chai, lon, gói...)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="number"
          min="0"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Số lượng nhập ban đầu"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="number"
          min="0"
          value={importPrice}
          onChange={(e) => setImportPrice(e.target.value)}
          placeholder="Giá nhập (đ)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="number"
          min="0"
          value={sellPrice}
          onChange={(e) => setSellPrice(e.target.value)}
          placeholder="Giá bán (đ)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <button
          type="submit"
          disabled={adding}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm hàng
        </button>
      </form>

      {/* Filter, Search & Export */}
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
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên hàng..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white border border-[#CBD5E1] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={loadImportHistory}
            className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <History className="w-3.5 h-3.5" />
            Lịch sử nhập
          </button>
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `kho-hang-${new Date().toISOString().split('T')[0]}.csv`,
                ['Mặt hàng', 'Chi nhánh', 'Đơn vị', 'Tồn sổ sách', 'Kiểm thực tế', 'Chênh lệch'],
                filtered.map((i) => [
                  i.name,
                  branches.find((b) => b.id === i.branch_id)?.name || '',
                  i.unit,
                  i.quantity,
                  i.actual_quantity ?? '',
                  i.actual_quantity !== null ? i.actual_quantity - i.quantity : '',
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

      {/* Inventory List */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            Chưa có mặt hàng nào trong kho.
          </div>
        ) : (
          filtered.map((item) => {
            const branchName = branches.find((b) => b.id === item.branch_id)?.name || ''
            const diff =
              item.actual_quantity !== null ? item.actual_quantity - item.quantity : null
            return (
              <div
                key={item.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm text-[#0F172A]">{item.name}</p>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1E3A8A] font-medium">
                      Còn: {item.quantity} {item.unit}
                    </span>
                    {sellPrices[item.id] ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        Bán: {sellPrices[item.id].toLocaleString('vi-VN')}đ/{item.unit}
                      </span>
                    ) : null}
                    {item.quantity <= 5 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
                        Sắp hết
                      </span>
                    )}
                    {diff !== null && diff < 0 && (
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-red-50 text-[#DC2626] font-medium">
                        <AlertTriangle className="w-3 h-3" />
                        Thất thoát: {Math.abs(diff)} {item.unit}
                      </span>
                    )}
                    {diff !== null && diff >= 0 && (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        Khớp thực tế ({item.actual_quantity} {item.unit})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    {branchName}
                    {lastActions[item.id]
                      ? ` • ${lastActions[item.id]}`
                      : item.updated_at
                        ? ` • Cập nhật: ${formatDateTime(item.updated_at)}`
                        : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {receiptImages[item.id] && (
                    <button
                      type="button"
                      onClick={() => setPreviewImage(receiptImages[item.id])}
                      className="w-9 h-9 rounded-lg overflow-hidden border border-[#CBD5E1] cursor-pointer"
                      title="Xem ảnh hóa đơn"
                    >
                      <img
                        src={receiptImages[item.id]}
                        alt="Hóa đơn"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                  <label
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1 cursor-pointer"
                    title="Chụp ảnh hóa đơn"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Hóa đơn</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleReceiptUpload(item.id, e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => adjustStock(item, -1)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    Bán / Xuất
                  </button>

                  <div className="flex items-center gap-1 pl-2 border-l border-[#E2E8F0]">
                    <input
                      type="number"
                      min="0"
                      value={actualInputs[item.id] ?? ''}
                      onChange={(e) =>
                        setActualInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Số lượng"
                      className="w-24 min-h-[36px] px-2.5 rounded-lg border border-[#CBD5E1] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => saveActualCheck(item)}
                      className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] text-xs font-medium cursor-pointer"
                    >
                      Đối chiếu
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="min-h-[36px] px-2 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                      title="Xóa mặt hàng"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {showHistory && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-bold text-base text-[#0F172A]">Lịch sử nhập kho</h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[#F1F5F9]">
              {historyLoading ? (
                <p className="text-sm text-[#64748B] py-6 text-center">Đang tải...</p>
              ) : historyRows.length === 0 ? (
                <p className="text-sm text-[#64748B] py-6 text-center">Chưa có lịch sử nhập kho nào.</p>
              ) : (
                historyRows.map((row) => {
                  const bName = branches.find((b) => b.id === row.branch_id)?.name || ''
                  const isEditing = editingId === row.id
                  return (
                    <div key={row.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="flex-1 min-w-[160px] min-h-[34px] px-2.5 rounded-lg border border-[#CBD5E1] text-xs"
                          />
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-28 min-h-[34px] px-2.5 rounded-lg border border-[#CBD5E1] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => saveHistoryEdit(row.id)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#1E3A8A] text-white text-xs font-medium cursor-pointer"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 text-xs cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <p className="text-sm font-medium text-[#0F172A]">
                              {row.description || 'Nhập kho'}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {bName} • {row.transaction_date} •{' '}
                              <strong className="text-[#DC2626]">
                                {row.amount.toLocaleString('vi-VN')}đ
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(row.id)
                                setEditDesc(row.description || '')
                                setEditAmount(String(row.amount))
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-[#334155] cursor-pointer"
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteHistoryRow(row.id)}
                              className="min-h-[32px] px-2 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                              title="Xóa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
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
            <img src={previewImage} alt="Ảnh hóa đơn" className="w-full h-auto" />
          </div>
        </div>
      )}
    </div>
  )
}
