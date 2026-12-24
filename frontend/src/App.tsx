
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { AppLayout } from "./components/layout/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";



import DashboardPage from "./pages/DashboardPage";
import UploadBatchPage from "./pages/UploadBatchPage";
import BatchProcessingPage from "./pages/BatchProcessingPage";
import ReviewQueuePage from "./pages/ReviewQueuePage";
import InvoiceDetailPage from "./pages/InvoiceDetailPage";
import DuplicateDetectionPage from "./pages/DuplicateDetectionPage";
import BatchHistoryPage from "./pages/BatchHistoryPage";
import BatchDetailsPage from "./pages/BatchDetailsPage";
export default function App() {
  const token = localStorage.getItem("aiva_access_token");

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <Navigate
              to={token ? "/dashboard" : "/signup"}
              replace
            />
          }
        />

        <Route
          path="/signup"
          element={
            token ? <Navigate to="/dashboard" replace /> : <SignUp />
          }
        />

        

        <Route element={<ProtectedRoute />}>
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
          </Route>
        </Route>

       
        <Route
  path="/batches/:batchId"
  element={<BatchDetailsPage />}
/>
      </Routes>
    </BrowserRouter>
  );
}
