'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Wallet } from 'lucide-react'
import { exportToCsv } from '@/lib/exportCsv'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'

interface Branch {
  id: string
  name: string
}

interface Transaction {
  id: string
  branch_id: string
  type: 'income' | 'expense'
  amount: number
  category: string
  description: string | null
  transaction_date: string
}

export function FinanceClient({
  initialTransactions,
  branches,
}: {
  initialTransactions: Transaction[]
  branches: Branch[]
}) {
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions)
  const [branchId, setBranchId] = useState(branches[0]?.id || '')
  const [type, setType] = useState<'income' | 'expense'>('income')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Tiền phòng')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [adding, setAdding] = useState(false)
  const supabase = createClient()

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)
  const netProfit = totalIncome - totalExpense

  const chartData = branches.map((b) => {
    const bTx = transactions.filter((t) => t.branch_id === b.id)
    const sumBy = (pred: (t: Transaction) => boolean) =>
      bTx.filter(pred).reduce((s, t) => s + t.amount, 0)

    return {
      name: b.name.replace(' Homestay', ''),
      'Tiền phòng': sumBy(
        (t) => t.type === 'income' && !t.category.toLowerCase().includes('bán hàng')
      ),
      'Bán hàng': sumBy(
        (t) => t.type === 'income' && t.category.toLowerCase().includes('bán hàng')
      ),
      'Chiết khấu': sumBy(
        (t) => t.type === 'expense' && t.category.toLowerCase().includes('chiết khấu')
      ),
      'Nhập hàng': sumBy(
        (t) => t.type === 'expense' && !t.category.toLowerCase().includes('chiết khấu')
      ),
    }
  })

  const formatVND = (n: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = parseInt(amount, 10)
    if (!num || num <= 0 || !branchId) return
    setAdding(true)

    const { data, error } = await supabase
      .from('transactions')
      .insert({
        branch_id: branchId,
        type,
        amount: num,
        category: category.trim() || (type === 'income' ? 'Tiền phòng' : 'Chi phí khác'),
        transaction_date: date,
      })
      .select()
      .single()

    if (!error && data) {
      setTransactions((prev) => [data as Transaction, ...prev])
      setAmount('')
    }
    setAdding(false)
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            exportToCsv(
              `thu-chi-${new Date().toISOString().split('T')[0]}.csv`,
              ['Ngày', 'Chi nhánh', 'Loại', 'Hạng mục', 'Số tiền (VND)', 'Ghi chú'],
              transactions.map((t) => [
                t.transaction_date,
                branches.find((b) => b.id === t.branch_id)?.name || '',
                t.type === 'income' ? 'Thu' : 'Chi',
                t.category,
                t.amount,
                t.description || '',
              ])
            )
          }
          className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Xuất CSV
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-sm text-[#475569]">Tổng thu</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{formatVND(totalIncome)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-sm text-[#475569]">Tổng chi</p>
          <p className="text-2xl font-bold text-[#DC2626] mt-1">{formatVND(totalExpense)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <p className="text-sm text-[#475569] flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-[#1E3A8A]" />
            Lợi nhuận ròng
          </p>
          <p className="text-2xl font-bold text-[#1E3A8A] mt-1">{formatVND(netProfit)}</p>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
        <h2 className="text-base font-semibold text-[#0F172A] mb-4">
          So sánh Thu - Chi theo chi nhánh
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Tiền phòng" fill="#1E3A8A" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Bán hàng" fill="#10B981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Nhập hàng" fill="#DC2626" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Chiết khấu" fill="#F59E0B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Add Transaction Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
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
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'income' | 'expense')}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="income">Khoản Thu (+)</option>
          <option value="expense">Khoản Chi (-)</option>
        </select>
        <input
          type="number"
          required
          min={1000}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Số tiền (VNĐ)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Hạng mục (Tiền phòng, Điện nước...)"
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
        />
        <button
          type="submit"
          disabled={adding}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Lưu
        </button>
      </form>

      {/* Transaction History */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
        {transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            Chưa có giao dịch thu chi nào.
          </div>
        ) : (
          transactions.map((t) => {
            const branchName = branches.find((b) => b.id === t.branch_id)?.name || ''
            const isIncome = t.type === 'income'
            return (
              <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      isIncome ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#DC2626]'
                    }`}
                  >
                    {isIncome ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-sm text-[#0F172A]">{t.category}</p>
                    <p className="text-xs text-[#64748B]">
                      {branchName} • {t.transaction_date}
                    </p>
                  </div>
                </div>
                <p
                  className={`font-semibold text-sm ${
                    isIncome ? 'text-emerald-700' : 'text-[#DC2626]'
                  }`}
                >
                  {isIncome ? '+' : '-'}
                  {formatVND(t.amount)}
                </p>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
