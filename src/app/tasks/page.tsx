import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/AppShell'
import { TasksClient } from '@/components/TasksClient'

export default async function TasksPage() {
  const supabase = await createClient()
  const [
    {
      data: { user },
    },
    { data: branches },
    { data: tasks },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('branches').select('id, name').order('name'),
    supabase.from('tasks').select('*').order('created_at', { ascending: false }),
  ])

  const { data: profile } = user
    ? await supabase.from('profiles').select('full_name, role').eq('id', user.id).maybeSingle()
    : { data: null }

  const role: 'admin' | 'staff' = profile?.role === 'staff' ? 'staff' : 'admin'
  const fullName = profile?.full_name || user?.email || 'Chủ Homestay'

  return (
    <AppShell role={role} fullName={fullName}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A]">Giao việc & Bảo trì</h1>
        <p className="text-sm text-[#475569] mt-1">
          Chạm vào công việc để đánh dấu hoàn thành.
        </p>
      </div>
      <TasksClient initialTasks={tasks ?? []} branches={branches ?? []} />
    </AppShell>
  )
}
