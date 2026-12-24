import { Outlet, useLocation } from 'react-router-dom';
import { SidebarNav } from './SidebarNav';
import { TopBar } from './TopBar';

const routeMeta: Record<string, { title: string; subtitle?: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Invoice processing overview' },
  '/upload': { title: 'Upload New Batch', subtitle: 'Submit invoices for AIVA processing' },
  '/batches/processing': { title: 'Batch Processing', subtitle: 'Monitor AIVA processing status' },
  '/review-queue': { title: 'Invoice Review Queue', subtitle: 'Invoices awaiting human review' },
  '/duplicates': { title: 'Duplicate Detection', subtitle: 'AIVA-surfaced potential duplicate invoices' },
  '/batch-history': { title: 'Batch History', subtitle: 'Previously processed batches' },
  '/invoices/:id': { title: 'Invoice Detail', subtitle: 'AIVA extraction and verification' },
};

export function AppLayout() {
  const location = useLocation();

  const meta = routeMeta[location.pathname] ?? {
    title: 'Invoice Detail',
    subtitle: 'AIVA extraction and verification',
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-56 shrink-0 bg-sidebar md:w-64">
        <SidebarNav />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={meta.title} subtitle={meta.subtitle} />
        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto w-full max-w-7xl animate-fade-in-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
