
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { AppLayout } from "./components/layout/AppLayout";

import DashboardPage from "./pages/DashboardPage";
import UploadBatchPage from "./pages/UploadBatchPage";
import BatchProcessingPage from "./pages/BatchProcessingPage";
import ReviewQueuePage from "./pages/ReviewQueuePage";
import InvoiceDetailPage from "./pages/InvoiceDetailPage";
import DuplicateDetectionPage from "./pages/DuplicateDetectionPage";
import BatchHistoryPage from "./pages/BatchHistoryPage";
import BatchDetailsPage from "./pages/BatchDetailsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Redirect home to dashboard */}
        <Route
          path="/"
          element={<Navigate to="/dashboard" replace />}
        />

        {/* Main application routes */}
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadBatchPage />} />
          <Route
            path="/batches/processing"
            element={<BatchProcessingPage />}
          />
          <Route
            path="/review-queue"
            element={<ReviewQueuePage />}
          />
          <Route
            path="/invoices/:id"
            element={<InvoiceDetailPage />}
          />
          <Route
            path="/duplicates"
            element={<DuplicateDetectionPage />}
          />
          <Route
            path="/batch-history"
            element={<BatchHistoryPage />}
          />
          <Route
            path="/batches/:batchId"
            element={<BatchDetailsPage />}
          />
        </Route>

        {/* Redirect unknown routes to dashboard */}
        <Route
          path="*"
          element={<Navigate to="/dashboard" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}
