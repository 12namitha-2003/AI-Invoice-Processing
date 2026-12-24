import { Bot } from 'lucide-react';
import { cn } from '../../lib/utils';

interface AivaBadgeProps {
  className?: string;
  showIcon?: boolean;
}

/** Small "AIVA Invoice Assistant" identity label used across the app. */
export function AivaBadge({ className, showIcon = true }: AivaBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary',
        className
      )}
    >
      {showIcon && <Bot className="h-3.5 w-3.5" aria-hidden />}
      AIVA Invoice Assistant
    </span>
  );
}
