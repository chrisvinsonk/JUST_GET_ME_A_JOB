import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import CommandCenter from './pages/CommandCenter'
import HomePage from './pages/HomePage'
import CampaignConfig from './pages/CampaignConfig'
import JobExplorer from './pages/JobExplorer'
import Pipeline from './pages/PipelinePage'
import ReviewQueue from './pages/ReviewQueue'
import ResumeStudio from './pages/ResumeStudio'
import OutreachStudio from './pages/OutreachStudio'
import ApplicationTracker from './pages/ApplicationTracker'
import FollowUpCenter from './pages/FollowUpCenter'
import WeeklyAnalytics from './pages/WeeklyAnalytics'
import CandidateProfile from './pages/CandidateProfile'
import Settings from './pages/Settings'
import Config from './pages/Config'
import PortalsManager from './pages/PortalsManager'
import DocumentsManager from './pages/DocumentsManager'
import PreparationManager from './pages/PreparationManager'

const router = createBrowserRouter([
  { path: '/', element: <Layout><HomePage /></Layout> },
  { path: '/command-center', element: <Layout><CommandCenter /></Layout> },
  { path: '/campaign', element: <Layout><CampaignConfig /></Layout> },
  { path: '/jobs', element: <Layout><JobExplorer /></Layout> },
  { path: '/pipeline', element: <Layout><Pipeline /></Layout> },
  { path: '/review', element: <Layout><ReviewQueue /></Layout> },
  { path: '/resume', element: <Layout><ResumeStudio /></Layout> },
  { path: '/outreach', element: <Layout><OutreachStudio /></Layout> },
  { path: '/tracker', element: <Layout><ApplicationTracker /></Layout> },
  { path: '/followups', element: <Layout><FollowUpCenter /></Layout> },
  { path: '/analytics', element: <Layout><WeeklyAnalytics /></Layout> },
  { path: '/profile', element: <Layout><CandidateProfile /></Layout> },
  { path: '/settings', element: <Layout><Settings /></Layout> },
  { path: '/config', element: <Layout><Config /></Layout> },
  { path: '/portals', element: <Layout><PortalsManager /></Layout> },
  { path: '/documents', element: <Layout><DocumentsManager /></Layout> },
  { path: '/preparation', element: <Layout><PreparationManager /></Layout> },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
