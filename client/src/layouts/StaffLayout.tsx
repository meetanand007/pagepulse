import {
  ArrowLeftRight,
  BarChart3,
  BookCopy,
  BookOpen,
  ClockAlert,
  DoorOpen,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  ShieldCheck,
  Users,
  UserSquare2,
} from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';

export function StaffLayout() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const navItems: NavItem[] = [
    { to: '/staff', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/staff/books', label: 'Books', icon: BookOpen },
    { to: '/staff/copies', label: 'Copies Inventory', icon: BookCopy },
    { to: '/staff/categories', label: 'Categories & Authors', icon: FolderTree },
    { to: '/staff/circulation', label: 'Issue / Return / Renew', icon: ArrowLeftRight },
    { to: '/staff/overdue', label: 'Overdue Loans', icon: ClockAlert },
    { to: '/staff/members', label: 'Members', icon: Users },
    ...(isAdmin
      ? [{ to: '/staff/users', label: 'Staff & Users', icon: ShieldCheck, badge: 'Admin' }]
      : []),
    { to: '/staff/visits', label: 'Visits', icon: DoorOpen },
    { to: '/staff/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/staff/reports', label: 'Reports & CSV', icon: FileSpreadsheet },
    { to: '/staff/profile', label: 'Account', icon: UserSquare2 },
  ];

  return (
    <AppShell
      user={user}
      navItems={navItems}
      roleLabel={isAdmin ? 'Admin' : 'Librarian'}
      onLogout={() => void logout()}
    >
      <Outlet />
    </AppShell>
  );
}
