import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { TOTAL_IPA_COUNT } from '../data/ipaLoader'
import { TOTAL_LISTENING_COUNT } from '../data/listeningLoader'
import { TOTAL_READING_COUNT } from '../data/readingLoader'
import {
  db,
  exportAllData,
  getOrInitSettings,
  importAllData,
  resetAllProgress,
  updateUserSettings,
  validateBackupPayload,
} from '../db/database'
import { useLiveQuery } from '../hooks/useLiveQuery'
import { useSpeechVoices } from '../hooks/useSpeechVoices'
import { useTheme } from '../hooks/useTheme'
import type { BackupPayload, SpeechRate, ThemeMode } from '../types/settings'
import { isSpeechSupported, speakEnglish } from '../utils/speech'

interface FeedbackNotice {
  type: 'success' | 'error'
  text: string
}

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const voices = useSpeechVoices()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const settings = useLiveQuery(() => getOrInitSettings(), [], null)
  const counts = useLiveQuery(
    async () => {
      const [
        ipaMastered,
        ipaTotal,
        grammarCount,
        srsCount,
        mistakeCount,
        readingCompleted,
        listeningCompleted,
        savedVocabCount,
        activeDaysCount,
      ] = await Promise.all([
        db.ipaProgress.filter((item) => item.mastered).count(),
        db.ipaProgress.count(),
        db.grammarProgress.count(),
        db.srsStates.count(),
        db.mistakes.count(),
        db.readingProgress.filter((item) => item.completed).count(),
        db.listeningProgress.filter((item) => item.completed).count(),
        db.savedVocab.count(),
        db.dailyActivity.filter((item) => item.count > 0).count(),
      ])
      return {
        ipaMastered,
        ipaTotal,
        grammarCount,
        srsCount,
        mistakeCount,
        readingCompleted,
        listeningCompleted,
        savedVocabCount,
        activeDaysCount,
      }
    },
    [],
    {
      ipaMastered: 0,
      ipaTotal: 0,
      grammarCount: 0,
      srsCount: 0,
      mistakeCount: 0,
      readingCompleted: 0,
      listeningCompleted: 0,
      savedVocabCount: 0,
      activeDaysCount: 0,
    },
  )

  const [notice, setNotice] = useState<FeedbackNotice | null>(null)
  const [pendingImport, setPendingImport] = useState<{
    fileName: string
    payload: BackupPayload
  } | null>(null)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  const speechAvailable = isSpeechSupported()
  const currentRate: SpeechRate = settings?.speechRate ?? 1.0
  const currentVoiceName = settings?.preferredVoiceName ?? ''

  const handleThemeSelect = (nextTheme: ThemeMode) => {
    setTheme(nextTheme)
  }

  const handleRateChange = async (rate: SpeechRate) => {
    await updateUserSettings({ speechRate: rate })
    setNotice({
      type: 'success',
      text: `Đã lưu tốc độ phát âm mặc định: ${rate === 0.75 ? '0.75x (Chậm)' : '1.0x (Chuẩn)'}.`,
    })
  }

  const handleVoiceChange = async (event: ChangeEvent<HTMLSelectElement>) => {
    const nextVoice = event.target.value
    await updateUserSettings({ preferredVoiceName: nextVoice })
    setNotice({
      type: 'success',
      text: nextVoice
        ? `Đã chọn giọng đọc: ${nextVoice}.`
        : 'Đã chuyển về chế độ tự động ưu tiên giọng Anh-Mỹ (en-US).',
    })
  }

  const handleTestVoice = () => {
    speakEnglish('Hello! Welcome to English Hub. Let us practice clearly.', {
      rate: currentRate,
      preferredVoiceName: currentVoiceName,
    })
  }

  const handleExport = async () => {
    setBusyAction('export')
    setNotice(null)
    try {
      const payload = await exportAllData()
      const jsonString = JSON.stringify(payload, null, 2)
      const blob = new Blob([jsonString], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const dateStamp = new Date().toISOString().slice(0, 10)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `english-hub-backup-${dateStamp}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)

      setNotice({
        type: 'success',
        text: `Đã tải về bản sao lưu thành công (${payload.data.ipaProgress.length} bản ghi IPA, ${payload.data.grammarProgress.length} bài ngữ pháp, ${payload.data.readingProgress.length} bài đọc hiểu, ${payload.data.listeningProgress.length} bài luyện nghe, ${payload.data.savedVocab.length} từ đã lưu, ${payload.data.dailyActivity.length} ngày học).`,
      })
    } catch {
      setNotice({
        type: 'error',
        text: 'Không thể xuất tệp sao lưu. Vui lòng thử lại.',
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setNotice(null)
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const validated = validateBackupPayload(parsed)
      setPendingImport({ fileName: file.name, payload: validated })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Tệp sao lưu không đúng định dạng hợp lệ.'
      setPendingImport(null)
      setNotice({
        type: 'error',
        text: `Không thể đọc tệp sao lưu: ${message} Hãy chọn tệp được xuất từ English Hub.`,
      })
    }
  }

  const handleConfirmImport = async () => {
    if (!pendingImport) return
    setBusyAction('import')
    setNotice(null)
    try {
      const summary = await importAllData(pendingImport.payload)
      if (pendingImport.payload.data.settings) {
        setTheme(pendingImport.payload.data.settings.theme)
      }
      setPendingImport(null)
      setNotice({
        type: 'success',
        text: `Khôi phục dữ liệu thành công: ${summary.ipaProgress} âm IPA, ${summary.grammarProgress} bài ngữ pháp, ${summary.srsStates} thẻ từ vựng, ${summary.readingProgress} bài đọc hiểu, ${summary.listeningProgress} bài luyện nghe, ${summary.savedVocab} từ đã lưu, ${summary.dailyActivity} ngày học và ${summary.mistakes} lỗi sai.`,
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Lỗi không xác định.'
      setNotice({
        type: 'error',
        text: `Khôi phục thất bại: ${message}`,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleConfirmReset = async () => {
    setBusyAction('reset')
    setNotice(null)
    try {
      await resetAllProgress()
      setConfirmResetOpen(false)
      setNotice({
        type: 'success',
        text: 'Đã đặt lại toàn bộ tiến độ học tập trên thiết bị này.',
      })
    } catch {
      setNotice({
        type: 'error',
        text: 'Không thể đặt lại tiến độ. Vui lòng thử lại.',
      })
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-1.5">
        <p className="text-sm font-medium text-accent">Tùy chỉnh &amp; Dữ liệu</p>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Cài đặt cá nhân
        </h1>
        <p className="text-base text-ink-muted">
          Tùy chỉnh nền dịu mắt, tốc độ giọng đọc Anh-Mỹ và sao lưu toàn bộ tiến
          độ học sang tệp cá nhân để dùng trên nhiều thiết bị.
        </p>
      </header>

      {/* Live Status Notice */}
      <div role="status" aria-live="polite">
        {notice ? (
          <div
            className={[
              'flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium',
              notice.type === 'success'
                ? 'bg-correct-bg text-correct'
                : 'bg-wrong-bg text-wrong',
            ].join(' ')}
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{notice.text}</span>
          </div>
        ) : null}
      </div>

      {/* Appearance Theme */}
      <section
        aria-labelledby="appearance-heading"
        className="rounded-2xl border border-line bg-card p-6 space-y-4"
      >
        <div className="space-y-1">
          <h2 id="appearance-heading" className="text-lg font-semibold text-ink">
            Chế độ hiển thị chống mỏi mắt
          </h2>
          <p className="text-sm text-ink-muted">
            Trạng thái giao diện được lưu tự động để giữ nguyên ở những lần mở sau.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={theme === 'warm-paper'}
            onClick={() => handleThemeSelect('warm-paper')}
            className={[
              'flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              theme === 'warm-paper'
                ? 'border-accent bg-accent-soft/60'
                : 'border-line bg-page hover:bg-subtle',
            ].join(' ')}
          >
            <span
              className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] text-[#0F766E]"
              aria-hidden="true"
            >
              <Sun className="h-5 w-5" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-ink">Warm Paper</p>
              <p className="text-xs text-ink-muted">
                Nền giấy ấm #FAF8F5 — dịu mắt khi học ban ngày.
              </p>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={theme === 'soft-dark'}
            onClick={() => handleThemeSelect('soft-dark')}
            className={[
              'flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              theme === 'soft-dark'
                ? 'border-accent bg-accent-soft/60'
                : 'border-line bg-page hover:bg-subtle',
            ].join(' ')}
          >
            <span
              className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#374151] bg-[#111827] text-[#2DD4BF]"
              aria-hidden="true"
            >
              <Moon className="h-5 w-5" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-ink">Soft Dark</p>
              <p className="text-xs text-ink-muted">
                Nền tối dịu #111827 — giảm chói khi học buổi tối.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Speech / TTS Settings */}
      <section
        aria-labelledby="speech-heading"
        className="rounded-2xl border border-line bg-card p-6 space-y-5"
      >
        <div className="space-y-1">
          <h2 id="speech-heading" className="text-lg font-semibold text-ink">
            Âm thanh phát âm
          </h2>
          <p className="text-sm text-ink-muted">
            Ưu tiên giọng Anh-Mỹ (<span translate="no">en-US</span>) cho toàn bộ từ
            mẫu và bài tập.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <span className="block text-sm font-medium text-ink">
              Tốc độ đọc mặc định
            </span>
            <div className="flex flex-wrap gap-2">
              {([0.75, 1.0] as const).map((rate) => {
                const selected = currentRate === rate
                return (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => void handleRateChange(rate)}
                    className={[
                      'h-10 rounded-xl border px-4 text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      selected
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-page text-ink-muted hover:bg-subtle hover:text-ink',
                    ].join(' ')}
                  >
                    {rate === 0.75 ? '0.75x — Đọc chậm dễ nghe' : '1.0x — Tốc độ tự nhiên'}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="voice-select"
              className="block text-sm font-medium text-ink"
            >
              Giọng đọc tiếng Anh trên trình duyệt
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <select
                id="voice-select"
                name="preferredVoiceName"
                value={currentVoiceName}
                onChange={(e) => void handleVoiceChange(e)}
                disabled={!speechAvailable}
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-page px-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
              >
                <option value="">Tự động ưu tiên giọng Anh-Mỹ (en-US)</option>
                {voices.map((voice) => (
                  <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleTestVoice}
                disabled={!speechAvailable}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-page px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Nghe thử</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Backup & Restore */}
      <section
        aria-labelledby="backup-heading"
        className="rounded-2xl border border-line bg-card p-6 space-y-5"
      >
        <div className="space-y-1">
          <h2 id="backup-heading" className="text-lg font-semibold text-ink">
            Sao lưu &amp; Khôi phục dữ liệu
          </h2>
          <p className="text-sm text-ink-muted">
            Toàn bộ tiến độ học tập được lưu trực tiếp trên trình duyệt này. Hãy
            tải về tệp sao lưu định kỳ để chuyển sang thiết bị khác hoặc phòng
            trường hợp xóa dữ liệu trình duyệt.
          </p>
        </div>

        {/* Local Progress Summary */}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">IPA đã vững</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.ipaMastered}/{TOTAL_IPA_COUNT}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Bài ngữ pháp</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.grammarCount}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Thẻ từ vựng đang ôn</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.srsCount}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Bài đọc hiểu</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.readingCompleted}/{TOTAL_READING_COUNT}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Bài luyện nghe</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.listeningCompleted}/{TOTAL_LISTENING_COUNT}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Từ đã lưu khi đọc &amp; nghe</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.savedVocabCount}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Sổ tay lỗi sai</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.mistakeCount}
            </dd>
          </div>
          <div className="rounded-xl bg-page p-3.5">
            <dt className="text-xs text-ink-muted">Ngày có học</dt>
            <dd className="mt-1 text-lg font-bold text-ink tabular-nums">
              {counts.activeDaysCount}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExport()}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {busyAction === 'export' ? 'Đang tải về…' : 'Tải tệp sao lưu'}
            </span>
          </button>

          <input
            ref={fileInputRef}
            id="import-backup-input"
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileChosen(e)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-page px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Khôi phục từ tệp sao lưu</span>
          </button>
        </div>

        {/* Import Confirmation Card */}
        {pendingImport ? (
          <div className="rounded-2xl border border-accent/40 bg-accent-soft/50 p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                Xác nhận khôi phục từ tệp “{pendingImport.fileName}”
              </p>
              <p className="text-xs text-ink-muted">
                Sao lưu lúc:{' '}
                {dateFormatter.format(new Date(pendingImport.payload.exportedAt))}{' '}
                · Gồm {pendingImport.payload.data.ipaProgress.length} bản ghi
                IPA, {pendingImport.payload.data.grammarProgress.length} bài ngữ
                pháp, {pendingImport.payload.data.srsStates.length} thẻ từ vựng,{' '}
                {pendingImport.payload.data.readingProgress.length} bài đọc
                hiểu, {pendingImport.payload.data.listeningProgress.length} bài
                luyện nghe, {pendingImport.payload.data.savedVocab.length} từ đã
                lưu, {pendingImport.payload.data.dailyActivity.length} ngày học
                và {pendingImport.payload.data.mistakes.length} lỗi sai. Dữ liệu
                hiện tại sẽ được thay thế bằng bản sao lưu này.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleConfirmImport()}
                className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {busyAction === 'import'
                  ? 'Đang khôi phục…'
                  : 'Xác nhận khôi phục dữ liệu'}
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="inline-flex h-10 items-center rounded-xl border border-line bg-card px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Hủy
              </button>
            </div>
          </div>
        ) : null}

        {/* Reset Progress (with confirmation) */}
        <div className="border-t border-line pt-4">
          {!confirmResetOpen ? (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-wrong transition-colors duration-150 hover:bg-wrong-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Đặt lại toàn bộ tiến độ học tập</span>
            </button>
          ) : (
            <div
              role="alertdialog"
              aria-labelledby="reset-dialog-title"
              className="rounded-2xl border border-wrong/30 bg-wrong-bg/60 p-4 space-y-3"
            >
              <p id="reset-dialog-title" className="text-sm font-semibold text-wrong">
                Bạn chắc chắn muốn xóa toàn bộ tiến độ học?
              </p>
              <p className="text-xs text-ink-muted">
                Hành động này sẽ xóa tiến độ 44 âm IPA, ngữ pháp, thẻ từ vựng,
                bài đọc hiểu, bài luyện nghe, từ đã lưu khi đọc &amp; nghe, lịch
                sử ngày học và sổ tay lỗi sai trên trình duyệt hiện tại. Hãy tải
                tệp sao lưu trước nếu cần giữ lại.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleConfirmReset()}
                  className="inline-flex h-10 items-center rounded-xl bg-[#C2410C] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#9A3412] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {busyAction === 'reset' ? 'Đang xóa…' : 'Xác nhận đặt lại'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="inline-flex h-10 items-center rounded-xl border border-line bg-card px-4 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Giữ lại dữ liệu
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
