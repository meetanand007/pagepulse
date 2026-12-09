import { BookOpen, DoorOpen, History, LayoutDashboard, LibraryBig, User } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';

export function StudentLayout() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const navItems: NavItem[] = [
    { to: '/student', label: 'My Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/books', label: 'Browse Books', icon: LibraryBig },
    { to: '/student/loans', label: 'My Active Loans', icon: BookOpen },
    { to: '/student/history', label: 'Borrowing History', icon: History },
    { to: '/student/visits', label: 'My Visits', icon: DoorOpen },
    { to: '/student/profile', label: 'Profile', icon: User },
  ];

  return (
    <AppShell user={user} navItems={navItems} roleLabel="Student" onLogout={() => void logout()}>
      <Outlet />
    </AppShell>
  );
}
