import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ThemeProvider } from './context/ThemeProvider'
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
const VocabularyPage = lazy(() =>
  import('./pages/VocabularyPage').then((m) => ({
    default: m.VocabularyPage,
  })),
)
const VocabularyFocusPage = lazy(() =>
  import('./pages/VocabularyFocusPage').then((m) => ({
    default: m.VocabularyFocusPage,
  })),
)
const VocabularyMatchFocusPage = lazy(() =>
  import('./pages/VocabularyMatchFocusPage').then((m) => ({
    default: m.VocabularyMatchFocusPage,
  })),
)
const ReadingListPage = lazy(() =>
  import('./pages/ReadingListPage').then((m) => ({
    default: m.ReadingListPage,
  })),
)
const ReadingFocusPage = lazy(() =>
  import('./pages/ReadingFocusPage').then((m) => ({
    default: m.ReadingFocusPage,
  })),
)
const ListeningListPage = lazy(() =>
  import('./pages/ListeningListPage').then((m) => ({
    default: m.ListeningListPage,
  })),
)
const ListeningFocusPage = lazy(() =>
  import('./pages/ListeningFocusPage').then((m) => ({
    default: m.ListeningFocusPage,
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
            <Route path="/vocabulary/study" element={<VocabularyFocusPage />} />
            <Route path="/vocabulary/match" element={<VocabularyMatchFocusPage />} />
            <Route path="/reading/:passageId" element={<ReadingFocusPage />} />
            <Route
              path="/listening/:exerciseId"
              element={<ListeningFocusPage />}
            />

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
                  <VocabularyPage />
                </AppLayout>
              }
            />
            <Route
              path="/reading"
              element={
                <AppLayout>
                  <ReadingListPage />
                </AppLayout>
              }
            />
            <Route
              path="/listening"
              element={
                <AppLayout>
                  <ListeningListPage />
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
