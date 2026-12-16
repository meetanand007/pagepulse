import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  DoorOpen,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavGroup } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';

export function StaffLayout() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const navGroups: NavGroup[] = [
    {
      id: 'dashboard',
      to: '/staff',
      label: 'Dashboard',
      icon: LayoutDashboard,
      end: true,
    },
    {
      id: 'catalogue',
      to: '/staff/books',
      label: 'Catalogue',
      icon: BookOpen,
      matchPrefixes: ['/staff/books', '/staff/copies', '/staff/categories'],
      children: [
        { to: '/staff/books', label: 'Books', matchPrefixes: ['/staff/books'] },
        { to: '/staff/copies', label: 'Copies Inventory' },
        { to: '/staff/categories', label: 'Categories & Authors' },
      ],
    },
    {
      id: 'members',
      to: '/staff/members',
      label: 'Members',
      icon: Users,
      matchPrefixes: isAdmin ? ['/staff/members', '/staff/users'] : ['/staff/members'],
      children: isAdmin
        ? [
            { to: '/staff/members', label: 'Members', matchPrefixes: ['/staff/members'] },
            { to: '/staff/users', label: 'Staff & Users', badge: 'Admin' },
          ]
        : undefined,
    },
    {
      id: 'loans',
      to: '/staff/circulation',
      label: 'Loans',
      icon: ArrowLeftRight,
      matchPrefixes: ['/staff/circulation', '/staff/overdue'],
      children: [
        { to: '/staff/circulation', label: 'Issue / Return / Renew' },
        { to: '/staff/overdue', label: 'Overdue Loans' },
      ],
    },
    {
      id: 'analytics',
      to: '/staff/analytics',
      label: 'Analytics',
      icon: BarChart3,
      matchPrefixes: ['/staff/analytics', '/staff/reports'],
      children: [
        { to: '/staff/analytics', label: 'Analytics' },
        { to: '/staff/reports', label: 'Reports & CSV' },
      ],
    },
    {
      id: 'visits',
      to: '/staff/visits',
      label: 'Visits',
      icon: DoorOpen,
    },
    {
      id: 'settings',
      to: '/staff/settings',
      label: 'Settings',
      icon: Settings,
      matchPrefixes: ['/staff/settings', '/staff/profile'],
      children: [
        { to: '/staff/settings', label: 'Preferences' },
        { to: '/staff/profile', label: 'Account / Profile' },
      ],
    },
  ];

  return (
    <AppShell
      user={user}
      navGroups={navGroups}
      roleLabel={isAdmin ? 'Admin' : 'Librarian'}
      profilePath="/staff/profile"
      settingsPath="/staff/settings"
      onLogout={() => void logout()}
    >
      <Outlet />
    </AppShell>
  );
}
