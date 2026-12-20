import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ThemeProvider } from './context/ThemeProvider'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/DashboardPage'
import { IpaChartPage } from './pages/IpaChartPage'
import { IpaFocusPage } from './pages/IpaFocusPage'
import { SettingsPage } from './pages/SettingsPage'

const GrammarListPage = lazy(() =>
  import('./pages/GrammarListPage').then((m) => ({
    default: m.GrammarListPage,
  })),
)
const GrammarFocusPage = lazy(() =>
  import('./pages/GrammarFocusPage').then((m) => ({
    default: m.GrammarFocusPage,
  })),
)
const MistakeReviewFocusPage = lazy(() =>
  import('./pages/MistakeReviewFocusPage').then((m) => ({
    default: m.MistakeReviewFocusPage,
  })),
)

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-48 items-center justify-center p-8 text-sm text-ink-muted">
      Đang tải nội dung bài học…
    </div>
  )
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Focus Mode routes: auto-hide sidebar */}
            <Route path="/ipa/:soundId" element={<IpaFocusPage />} />
            <Route
              path="/grammar/mistakes/review"
              element={<MistakeReviewFocusPage />}
            />
            <Route path="/grammar/:lessonId" element={<GrammarFocusPage />} />

            {/* Standard App Shell routes */}
            <Route
              path="/"
              element={
                <AppLayout>
                  <DashboardPage />
                </AppLayout>
              }
            />
            <Route
              path="/ipa"
              element={
                <AppLayout>
                  <IpaChartPage />
                </AppLayout>
              }
            />
            <Route
              path="/grammar"
              element={
                <AppLayout>
                  <GrammarListPage />
                </AppLayout>
              }
            />
            <Route
              path="/vocabulary"
              element={
                <AppLayout>
                  <ComingSoonPage
                    moduleCode="Module 2 · Phase 1"
                    title="Từ vựng cốt lõi & SRS (SM-2)"
                    description="Hệ thống thẻ học từ vựng theo chủ đề thực tế kết hợp lịch ôn lặp lại ngắt quãng (Quên / Khó / Tốt / Dễ) sẽ được mở sau Module 1."
                    icon="vocabulary"
                  />
                </AppLayout>
              }
            />
            <Route
              path="/settings"
              element={
                <AppLayout>
                  <SettingsPage />
                </AppLayout>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
