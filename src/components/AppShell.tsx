'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard,
  BedDouble,
  CalendarCheck,
  ClipboardList,
  Wallet,
  LogOut,
  Home,
  Package,
} from 'lucide-react'

interface AppShellProps {
  children: React.ReactNode
  role: 'admin' | 'staff'
  fullName: string
}

export function AppShell({ children, role, fullName }: AppShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const navItems = [
    { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
    { href: '/rooms', label: 'Phòng', icon: BedDouble },
    { href: '/bookings', label: 'Lịch khách', icon: CalendarCheck },
    { href: '/tasks', label: 'Công việc', icon: ClipboardList },
    { href: '/inventory', label: 'Kho', icon: Package },
    ...(role === 'admin'
      ? [{ href: '/finance', label: 'Thu chi', icon: Wallet }]
      : []),
  ]

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8F0] px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
            <Home className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-sm text-[#0F172A] leading-tight">Homestay 3CN</p>
            <p className="text-xs text-[#64748B]">
              {role === 'admin' ? 'Chủ homestay' : 'Nhân viên'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E3A8A] text-white'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="pt-4 border-t border-[#E2E8F0]">
          <div className="px-3 py-2 mb-2">
            <p className="text-sm font-medium text-[#0F172A] truncate">{fullName}</p>
            <p className="text-xs text-[#64748B]">
              {role === 'admin' ? 'Toàn quyền 3 chi nhánh' : 'Nhân viên vận hành'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] text-white flex items-center justify-center">
            <Home className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-[#0F172A]">Homestay 3CN</span>
        </div>
        <button
          onClick={handleLogout}
          aria-label="Đăng xuất"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#475569] hover:text-[#DC2626] cursor-pointer"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] flex items-center justify-around px-1 py-1 safe-area-pb">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] px-2 py-1 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#1E3A8A]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${active ? 'stroke-[2.25]' : ''}`} />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
