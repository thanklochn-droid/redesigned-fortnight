'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AlertTriangle, Camera, CheckCircle2, Clock, Plus, Wrench, X } from 'lucide-react'

interface Branch {
  id: string
  name: string
}

interface Task {
  id: string
  branch_id: string
  title: string
  type: 'daily' | 'maintenance'
  priority: 'normal' | 'urgent'
  status: 'pending' | 'in_progress' | 'done'
  due_date: string | null
}

export function TasksClient({
  initialTasks,
  branches,
}: {
  initialTasks: Task[]
  branches: Branch[]
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks)
  const [title, setTitle] = useState('')
  const [branchId, setBranchId] = useState(branches[0]?.id || '')
  const [type, setType] = useState<'daily' | 'maintenance'>('daily')
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal')
  const [dueDate, setDueDate] = useState('')
  const [adding, setAdding] = useState(false)
  const [proofImages, setProofImages] = useState<Record<string, string>>({})
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const supabase = createClient()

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

  const handlePhotoUpload = async (task: Task, file: File | undefined) => {
    if (!file) return
    const dataUrl = await compressImage(file)
    setProofImages((prev) => ({ ...prev, [task.id]: dataUrl }))
    if (task.status !== 'done') {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: 'done' } : t))
      )
      await supabase.from('tasks').update({ status: 'done' }).eq('id', task.id)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !branchId) return
    setAdding(true)

    const { data, error } = await supabase
      .from('tasks')
      .insert({
        title: title.trim(),
        branch_id: branchId,
        type,
        priority,
        due_date: dueDate || null,
        status: 'pending',
      })
      .select()
      .single()

    if (!error && data) {
      setTasks((prev) => [data as Task, ...prev])
      setTitle('')
      setDueDate('')
    }
    setAdding(false)
  }

  const toggleDone = async (task: Task) => {
    const nextStatus: Task['status'] = task.status === 'done' ? 'pending' : 'done'
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    )
    await supabase.from('tasks').update({ status: nextStatus }).eq('id', task.id)
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nội dung công việc / sự cố..."
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm lg:col-span-2"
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
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'daily' | 'maintenance')}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="daily">Việc hằng ngày</option>
          <option value="maintenance">Sự cố / Bảo trì</option>
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as 'normal' | 'urgent')}
          className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
        >
          <option value="normal">Bình thường</option>
          <option value="urgent">Gấp</option>
        </select>
        <button
          type="submit"
          disabled={adding}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Giao việc
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
        {tasks.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            Chưa có công việc nào.
          </div>
        ) : (
          tasks.map((task) => {
            const branchName = branches.find((b) => b.id === task.branch_id)?.name || ''
            const isDone = task.status === 'done'
            return (
              <div
                key={task.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
              >
                <button
                  onClick={() => toggleDone(task)}
                  className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-5 h-5 text-[#64748B] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-medium text-sm ${
                        isDone ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1.5">
                      {task.type === 'maintenance' && <Wrench className="w-3 h-3" />}
                      {branchName}
                      {task.due_date ? ` • Hạn: ${task.due_date}` : ''}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {proofImages[task.id] && (
                    <button
                      type="button"
                      onClick={() => setPreviewImage(proofImages[task.id])}
                      className="w-9 h-9 rounded-lg overflow-hidden border border-[#CBD5E1] cursor-pointer"
                      title="Xem ảnh xác nhận"
                    >
                      <img
                        src={proofImages[task.id]}
                        alt="Ảnh xác nhận"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}

                  <label className="min-h-[34px] px-2.5 rounded-lg border border-[#CBD5E1] hover:bg-slate-50 text-xs font-medium text-[#334155] flex items-center gap-1 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Chụp ảnh</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload(task, e.target.files?.[0])}
                    />
                  </label>

                  {task.priority === 'urgent' && !isDone && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-[#DC2626]">
                      <AlertTriangle className="w-3 h-3" />
                      Gấp
                    </span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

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
            <img src={previewImage} alt="Ảnh xác nhận công việc" className="w-full h-auto" />
          </div>
        </div>
      )}
    </div>
  )
}
