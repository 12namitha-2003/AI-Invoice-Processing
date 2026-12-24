import { Bot } from 'lucide-react';
import { cn } from '../../lib/utils';

interface AivaMarkProps {
  className?: string;
  iconClassName?: string;
}

/** AIVA logo mark — shield-style AI assistant icon. */
export function AivaMark({ className, iconClassName }: AivaMarkProps) {
  return (
    <span
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary/15 text-sidebar-primary ring-1 ring-sidebar-primary/30',
        className
      )}
      aria-hidden
    >
      <Bot className={cn('h-5 w-5', iconClassName)} />
    </span>
  );
}
