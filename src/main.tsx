/* eslint-disable react-refresh/only-export-components */
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './feature-layout.css'
import './workspace.css'
import './cottage.css'
import './storybook.css'
import './memo.css'
import './encounter-scene.css'
import './foraging-scene.css'
import './patient-care.css'
import './archive-folds.css'
import './road.css'
import './journey-pages.css'
import './rest-season.css'
import './play-pages.css'
import './rules-page.css'
import AppErrorBoundary from './components/AppErrorBoundary'
import MemoButton from './components/MemoButton'
import { installErrorLog } from './components/errorLog'

const App = lazy(() => import('./App.tsx'))

// Remember recent errors so a memo can carry them. The console keeps working as before.
installErrorLog(window)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* If the app fails to load or to draw, the player gets a screen with a backup instead of a blank page. */}
    <AppErrorBoundary>
      <Suspense fallback={<main className="app-loading" role="status"><span aria-hidden="true">✿</span> 수첩을 펼치는 중이에요…</main>}>
        <App />
      </Suspense>
    </AppErrorBoundary>
  </StrictMode>,
)

// The 메모 button lives outside the app so it still works when the app has stopped.
const memoHost = document.createElement('div')
memoHost.id = 'memo-root'
memoHost.setAttribute('data-memo-ui', '')
document.body.appendChild(memoHost)
createRoot(memoHost).render(<StrictMode><MemoButton /></StrictMode>)
