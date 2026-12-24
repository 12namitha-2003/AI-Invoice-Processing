
import { UserRound } from 'lucide-react';

interface TopBarProps {
  title: string;
  subtitle?: string;
}

interface LoggedInUser {
  full_name?: string;
  email?: string;
}

export function TopBar({ title, subtitle }: TopBarProps) {
  const storedUser = localStorage.getItem('aiva_user');

  let user: LoggedInUser = {};

  try {
    user = storedUser ? JSON.parse(storedUser) : {};
  } catch {
    user = {};
  }

  const displayName = user.full_name || 'User';
  const displayEmail = user.email || '';

  return (
    <header className="sticky top-0 z-30 flex items-center gap-4 border-b bg-card/80 px-4 py-3 backdrop-blur md:px-8">

      {/* Page title */}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h1>

        {subtitle && (
          <p className="truncate text-xs text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>

      {/* Signed-in user */}
      <div className="flex items-center gap-3 rounded-lg border px-3 py-2">

        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
          <UserRound className="h-4 w-4 text-muted-foreground" />
        </div>

        <div className="hidden leading-tight sm:block">
          <p className="text-sm font-semibold text-foreground">
            {displayName}
          </p>

          <p className="text-[11px] text-muted-foreground">
            {displayEmail}
          </p>
        </div>

      </div>

    </header>
  );
}
