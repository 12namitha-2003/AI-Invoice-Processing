import { NavLink } from 'react-router-dom';
import {
  Bot,
  History,
  LayoutDashboard,
  ScanSearch,
  Upload,
  ClipboardCheck,
  Layers,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { AivaMark } from '../aiva/AivaMark';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'Upload New Batch', icon: Upload },
  { to: '/batches/processing', label: 'Batch Processing', icon: Layers },
  { to: '/review-queue', label: 'Invoice Review Queue', icon: ClipboardCheck },
  { to: '/duplicates', label: 'Duplicate Detection', icon: ScanSearch },
  { to: '/batch-history', label: 'Batch History', icon: History },
];

export function SidebarNav() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <AivaMark className="bg-sidebar-primary/20 text-sidebar-primary ring-sidebar-primary/40" iconClassName="h-6 w-6" />
        <div className="leading-tight">
          <p className="text-lg font-bold tracking-tight text-white">
            AIVA<span className="aiva-gradient-text">.</span>
          </p>
          <p className="text-[11px] font-medium text-sidebar-foreground/70">AI Virtual Assistant</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[#126B85]/20 text-[#5fc3e0] border border-[#126B85]/60 shadow-sm'
                  : 'border border-transparent text-sidebar-foreground hover:bg-white/5 hover:text-white'
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 px-5 py-4">
        <div className="flex items-start gap-2.5 rounded-lg bg-sidebar-accent/50 p-3">
          <Bot className="mt-0.5 h-4 w-4 shrink-0 text-sidebar-primary" aria-hidden />
          <p className="text-[11px] leading-relaxed text-sidebar-foreground">
            AIVA is ready to assist with invoice extraction and verification once batch data is available.
          </p>
        </div>
      </div>
    </div>
  );
}
