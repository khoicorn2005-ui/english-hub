import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { FocusLayout } from '../components/FocusLayout'
import { DictationSessionView } from '../components/listening/DictationSessionView'
import { PictureSessionView } from '../components/listening/PictureSessionView'
import { getListeningExerciseById } from '../data/listeningLoader'

export function ListeningFocusPage() {
  const { exerciseId } = useParams<{ exerciseId: string }>()
  const exercise = getListeningExerciseById(exerciseId)

  if (!exercise) {
    return (
      <FocusLayout
        exitTo="/listening"
        exitLabel="Luyện nghe"
        progressPercent={0}
        progressLabel="Không tìm thấy bài luyện nghe"
      >
        <section className="rounded-2xl border border-line bg-card p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">
            Không tìm thấy bài luyện nghe này
          </h1>
          <p className="text-base text-ink-muted">
            Bài luyện nghe có thể đã thay đổi đường dẫn. Hãy quay lại danh sách
            Luyện nghe để chọn bài phù hợp nhé.
          </p>
          <div className="pt-2">
            <Link
              to="/listening"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Về danh sách Luyện nghe</span>
            </Link>
          </div>
        </section>
      </FocusLayout>
    )
  }

  if (exercise.mode === 'dictation') {
    return <DictationSessionView key={exercise.id} exercise={exercise} />
  }

  return <PictureSessionView key={exercise.id} exercise={exercise} />
}
