import { BookOpen, DoorOpen, LayoutDashboard, LibraryBig, Settings } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavGroup } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';

export function StudentLayout() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const navGroups: NavGroup[] = [
    {
      id: 'dashboard',
      to: '/student',
      label: 'My Dashboard',
      icon: LayoutDashboard,
      end: true,
    },
    {
      id: 'catalogue',
      to: '/student/books',
      label: 'Browse Books',
      icon: LibraryBig,
    },
    {
      id: 'loans',
      to: '/student/loans',
      label: 'Loans',
      icon: BookOpen,
      matchPrefixes: ['/student/loans', '/student/history'],
      children: [
        { to: '/student/loans', label: 'My Active Loans' },
        { to: '/student/history', label: 'Borrowing History' },
      ],
    },
    {
      id: 'visits',
      to: '/student/visits',
      label: 'My Visits',
      icon: DoorOpen,
    },
    {
      id: 'settings',
      to: '/student/settings',
      label: 'Settings',
      icon: Settings,
      matchPrefixes: ['/student/settings', '/student/profile'],
      children: [
        { to: '/student/settings', label: 'Preferences' },
        { to: '/student/profile', label: 'Profile' },
      ],
    },
  ];

  return (
    <AppShell
      user={user}
      navGroups={navGroups}
      roleLabel="Member"
      profilePath="/student/profile"
      settingsPath="/student/settings"
      onLogout={() => void logout()}
    >
      <Outlet />
    </AppShell>
  );
}
