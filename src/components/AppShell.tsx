import { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
}

/** Applies bottom padding for the mobile nav only when the user is logged in. */
export default function AppShell({ children }: AppShellProps) {
  const { user } = useAuth();

  return (
    <div className={cn(user && 'pb-nav lg:pb-0')}>
      {children}
    </div>
  );
}
