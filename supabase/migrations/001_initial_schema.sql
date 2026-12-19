-- 1. Bảng Chi nhánh (Branches)
CREATE TABLE IF NOT EXISTS branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Thêm sẵn 3 chi nhánh mặc định
INSERT INTO branches (name) VALUES
  ('Du Thuyền Homestay'),
  ('An House Homestay'),
  ('Đường Lâm')
ON CONFLICT (name) DO NOTHING;

-- 2. Bảng Hồ sơ người dùng & Phân quyền (Profiles)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'staff')) DEFAULT 'staff',
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Bảng Phòng (Rooms)
CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting', 'cleaning', 'ready')) DEFAULT 'ready',
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Bảng Đặt phòng / Check-in & Check-out (Bookings)
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('upcoming', 'checked_in', 'checked_out')) DEFAULT 'upcoming',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Bảng Công việc & Bảo trì (Tasks)
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('daily', 'maintenance')) DEFAULT 'daily',
  priority TEXT NOT NULL CHECK (priority IN ('normal', 'urgent')) DEFAULT 'normal',
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'done')) DEFAULT 'pending',
  assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Bảng Thu chi (Transactions - Chỉ dành cho Chủ)
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount BIGINT NOT NULL CHECK (amount >= 0),
  category TEXT NOT NULL,
  description TEXT,
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Bật Row Level Security (RLS) cho tất cả các bảng
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Helper function kiểm tra quyền Admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Helper function lấy branch_id của user hiện tại
CREATE OR REPLACE FUNCTION my_branch_id()
RETURNS UUID AS $$
  SELECT branch_id FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Policies cho branches
CREATE POLICY "Ai đã đăng nhập đều xem được chi nhánh" ON branches
  FOR SELECT TO authenticated USING (true);

-- Policies cho profiles
CREATE POLICY "Xem profile của chính mình hoặc admin xem tất cả" ON profiles
  FOR SELECT TO authenticated USING (id = auth.uid() OR is_admin());
CREATE POLICY "Admin quản lý toàn bộ profiles" ON profiles
  FOR ALL TO authenticated USING (is_admin());

-- Policies cho rooms
CREATE POLICY "Admin toàn quyền rooms, Staff chỉ xem/sửa chi nhánh mình" ON rooms
  FOR ALL TO authenticated USING (is_admin() OR branch_id = my_branch_id());

-- Policies cho bookings
CREATE POLICY "Admin toàn quyền bookings, Staff chỉ xem/sửa chi nhánh mình" ON bookings
  FOR ALL TO authenticated USING (is_admin() OR branch_id = my_branch_id());

-- Policies cho tasks
CREATE POLICY "Admin toàn quyền tasks, Staff chỉ xem/sửa chi nhánh mình" ON tasks
  FOR ALL TO authenticated USING (is_admin() OR branch_id = my_branch_id());

-- Policies cho transactions (CHỈ ADMIN)
CREATE POLICY "Chỉ Admin mới được xem và thao tác Thu chi" ON transactions
  FOR ALL TO authenticated USING (is_admin());
