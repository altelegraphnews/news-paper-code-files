import apiClient from './client'

export type ReportKind = 'problem' | 'suggestion' | 'correction' | 'other'
export type ReportStatus = 'new' | 'in_progress' | 'resolved' | 'dismissed'

export interface Report {
  _id: string
  kind: ReportKind
  message: string
  pageUrl?: string
  name?: string
  email?: string
  status: ReportStatus
  staffNote?: string
  handledBy?: { _id: string; name: string }
  createdAt: string
  updatedAt: string
}

export const reportsApi = {
  list: (params: { status?: ReportStatus; page?: number; limit?: number }) =>
    apiClient.get('/reports', { params }),

  newCount: () =>
    apiClient.get('/reports/new-count'),

  update: (id: string, data: { status?: ReportStatus; staffNote?: string }) =>
    apiClient.patch(`/reports/${id}`, data),
}
