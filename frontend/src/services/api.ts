/// <reference types="vite/client" />
import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:9090'

export const api = axios.create({
  baseURL: `${API_BASE}/api`,
  headers: { 'Content-Type': 'application/json' },
})

// Candidate profile
export const listProfiles = () => api.get('/profile/')
export const getProfile = (id: string) => api.get(`/profile/${id}/`)
export const createProfile = (data: any) => api.post('/profile/', data)
export const updateProfile = (id: string, data: any) => api.patch(`/profile/${id}/`, data)

// Campaigns
export const listCampaigns = () => api.get('/campaign/')
export const getCampaign = (id: string) => api.get(`/campaign/${id}/`)
export const createCampaign = (data: any) => api.post('/campaign/', data)
export const updateCampaign = (id: string, data: any) => api.patch(`/campaign/${id}/`, data)
export const campaignMetrics = (id: string) => api.get(`/campaign/${id}/metrics`)

// Jobs
export const scanJobs = (data: any) => api.post('/discovery/scan', data)
export const listJobs = () => api.get('/jobs/')
export const getJob = (id: string) => api.get(`/jobs/${id}`)
export const scoreJob = (id: string, data: any) => api.post(`/jobs/${id}/match`, data)
export const runPipeline = (data: any) => api.post('/jobs/pipeline/run', data)

// Applications
export const listApplications = () => api.get('/applications/')
export const getApplication = (id: string) => api.get(`/applications/${id}/`)
export const createApplication = (data: any) => api.post('/applications/', data)
export const confirmApplication = (id: string, data: any) => api.post(`/applications/${id}/confirm`, data)
export const updateApplication = (id: string, data: any) => api.patch(`/applications/${id}/`, data)

// Matching
export const scoreJobApi = (id: string, data: any) => api.post(`/jobs/${id}/match`, data)

// Resume
export const generateResume = (data: any) => api.post('/resume/generate', data)
export const generateCoverLetter = (data: any) => api.post('/resume/cover-letter', data)
export const getCvContent = () => api.get('/cv/')
export const saveCvContent = (data: any) => api.post('/cv/save', data)
export const buildCvPreview = () => api.post('/cv/build-preview', data)
export const downloadCvHtml = () => api.get('/cv/download-html')
export const downloadCvPdf = () => api.get('/cv/download-pdf')
export const listCvTemplates = (kind: string) => api.get(`/cv/templates/${kind}`)

// Email drafts
export const listEmailDrafts = () => api.get('/email/')
export const createEmailDraft = (data: any) => api.post('/email/', data)
export const getEmailDraft = (id: string) => api.get(`/email/${id}/`)
export const updateEmailDraft = (id: string, data: any) => api.patch(`/email/${id}/`, data)
export const markEmailSent = (id: string) => api.post(`/email/${id}/send`)
export const generateEmailDraft = (data: any) => api.post('/email/generate-draft', data)

// Follow-ups
export const listFollowUps = () => api.get('/followups/')
export const createFollowUp = (data: any) => api.post('/followups/', data)
export const markFollowUpSent = (id: string) => api.post(`/followups/${id}/send`)

// Nudges
export const listNudges = () => api.get('/nudge/')
export const createNudge = (data: any) => api.post('/nudge/', data)
export const markNudgeSent = (id: string) => api.post(`/nudge/${id}/send`)

// Settings
export const listSettings = () => api.get('/settings/')
export const createSettings = (data: any) => api.post('/settings/', data)
export const updateSettings = (id: string, data: any) => api.patch(`/settings/${id}/`, data)

// Config (mirrors Career-Ops config module)
export const configGetAppearance = () => api.get('/config/appearance')
export const configPutAppearance = (data: any) => api.put('/config/appearance', data)
export const configGetProfile = () => api.get('/config/profile')
export const configPatchProfile = (data: any) => api.post('/config/profile', data)
export const configGetPageFormat = () => api.get('/config/page-format')
export const configPostPageFormat = (data: any) => api.post('/config/page-format', data)
export const configGetClis = () => api.get('/config/clis')
export const configGetFollowups = () => api.get('/config/followups')
export const configPostFollowups = (data: any) => api.post('/config/followups', data)

// Documents
export const listDocuments = () => api.get('/documents/list')
export const downloadDocument = (id: string) => api.get(`/documents/open-pdf?id=${encodeURIComponent(id)}`)

// Analytics
export const getAnalytics = () => api.get('/analytics/weekly')

// Evaluation
export const listEvaluations = () => api.get('/evaluations/')
export const createEvaluation = (data: any) => api.post('/evaluations/', data)
export const getEvaluation = (id: string) => api.get(`/evaluations/${id}/`)
export const getEvaluationReport = (id: string) => api.get(`/evaluations/${id}/report`)

// Portals
export const listPortals = () => api.get('/portals/')
export const savePortals = (data: any) => api.post('/portals/', data)
export const verifyPortals = (data: any) => api.post('/portals/health-check', data)

// Preparation
export const getPreparationOutput = () => api.get('/preparation/output')
export const getPreparationFile = (file: string) => api.get(`/preparation/output?file=${encodeURIComponent(file)}`)

// Review Queue
export const listReviewQueue = () => api.get('/review/')
export const reviewQueueItem = (id: string, data: any) => api.post(`/review/${id}/review`, data)

// ── Automated Pipeline ─────────────────────────────────────────────
export const startPipeline = (data: any) => api.post('/pipeline/run', data)
export const getPipelineRun = (id: string) => api.get(`/pipeline/run/${id}`)
export const listPipelineRuns = () => api.get('/pipeline/runs')
export const getPipelineSummary = (id: string) => api.get(`/pipeline/run/${id}/summary`)