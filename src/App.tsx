import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ThemeProvider } from './context/ThemeProvider'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/DashboardPage'
import { IpaChartPage } from './pages/IpaChartPage'
import { IpaFocusPage } from './pages/IpaFocusPage'
import { SettingsPage } from './pages/SettingsPage'

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Focus Mode route: auto-hides sidebar */}
          <Route path="/ipa/:soundId" element={<IpaFocusPage />} />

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
                <ComingSoonPage
                  moduleCode="Module 1 · Phase 1"
                  title="Ngữ pháp nền tảng"
                  description="Tô màu thành phần câu S-V-O, trục thời gian trực quan, bài tập điền từ & ghép câu kèm sổ tay lỗi sai sẽ được mở ở bước tiếp theo."
                  icon="grammar"
                />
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
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
