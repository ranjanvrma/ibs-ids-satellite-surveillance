import { useEffect } from 'react'
import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Sidebar, TopBar, MobileNav, NAV } from './components/Shell'
import Overview from './pages/Overview'
import Satellite from './pages/Satellite'
import VideoPage from './pages/Video'

export default function App() {
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0 })
    const page = NAV.find(n => n.to === location.pathname)
    document.title = page && page.to !== '/' ? `${page.label} · IBS·IDS` : 'IBS·IDS · Command Center'
  }, [location.pathname])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-h-dvh min-w-0 flex-col md:pl-[76px] lg:pl-[248px]">
        <TopBar />
        <main id="main" className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-12 lg:px-10">
          {/* Enter-only transition: exit animations on route change can stall
              when the outgoing page has its own presence/layout animations. */}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Routes location={location}>
              <Route path="/"          element={<Overview />} />
              <Route path="/satellite" element={<Satellite />} />
              <Route path="/video"     element={<VideoPage />} />
              <Route path="*"          element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
