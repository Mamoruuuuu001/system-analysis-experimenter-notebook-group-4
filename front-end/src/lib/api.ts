import axios, { AxiosError } from 'axios'
import type { Experiment, NodeStatus, ProjectSummary, SearchResult } from './types'

export const http = axios.create({ baseURL: '/api' })

export function errorMessage(err: unknown, fallback = 'Something went wrong') {
  if (err instanceof AxiosError) {
    const data = err.response?.data as { error?: { message?: string } } | undefined
    if (data?.error?.message) return data.error.message
    if (!err.response) return 'Cannot reach the server. Is the back-end running?'
  }
  if (err instanceof Error) return err.message
  return fallback
}

export function errorCode(err: unknown) {
  if (err instanceof AxiosError) return (err.response?.data as { error?: { code?: string } })?.error?.code
  return undefined
}

export interface ExperimentPatch {
  title?: string
  algorithm?: string | null
  version?: string | null
  seed?: number | null
  assignee?: string | null
  notes?: string | null
  progress?: number | null
  parameters?: Experiment['parameters']
  metrics?: Experiment['metrics']
  interim?: boolean
  tables?: Experiment['tables']
  attachments?: Experiment['attachments']
}

export interface BranchInput {
  title: string
  assignee?: string
  seed?: number | null
  version?: string
  algorithm?: string
  notes?: string
  parameters?: Experiment['parameters']
}

export interface SearchParams {
  q?: string
  status?: NodeStatus[]
  assignee?: string
  from?: string
  to?: string
  metric?: string
  mop?: string
  mvalue?: string
  param?: string
  pop?: string
  pvalue?: string
  sort?: string
}

export const api = {
  projects: () => http.get<{ projects: ProjectSummary[] }>('/projects').then((r) => r.data.projects),
  project: (id: string) => http.get<{ project: ProjectSummary }>(`/projects/${id}`).then((r) => r.data.project),
  createProject: (body: { name: string; description?: string; dueDate?: string | null; color?: string }) =>
    http.post<{ project: ProjectSummary }>('/projects', body).then((r) => r.data.project),
  updateProject: (id: string, body: { name?: string; description?: string; dueDate?: string | null; color?: string }) =>
    http.patch<{ project: ProjectSummary }>(`/projects/${id}`, body).then((r) => r.data.project),
  deleteProject: (id: string) => http.delete(`/projects/${id}`),
  uploadCover: (id: string, file: File) => {
    const fd = new FormData()
    fd.append('cover', file)
    return http.post<{ project: ProjectSummary }>(`/projects/${id}/cover`, fd).then((r) => r.data.project)
  },
  removeCover: (id: string) => http.delete<{ project: ProjectSummary }>(`/projects/${id}/cover`).then((r) => r.data.project),


  experiments: (projectId: string) =>
    http.get<{ experiments: Experiment[] }>(`/projects/${projectId}/experiments`).then((r) => r.data.experiments),
  experiment: (id: string) => http.get<{ experiment: Experiment }>(`/experiments/${id}`).then((r) => r.data.experiment),
  createExperiment: (projectId: string, body: BranchInput & { parentIds?: string[] }) =>
    http.post<{ experiment: Experiment }>(`/projects/${projectId}/experiments`, body).then((r) => r.data.experiment),
  updateExperiment: (id: string, body: ExperimentPatch) =>
    http.patch<{ experiment: Experiment }>(`/experiments/${id}`, body).then((r) => r.data.experiment),
  transition: (id: string, to: NodeStatus) =>
    http.post<{ experiment: Experiment; notice?: string }>(`/experiments/${id}/transition`, { to }).then((r) => r.data),
  branch: (id: string, body: BranchInput) =>
    http.post<{ experiment: Experiment }>(`/experiments/${id}/branch`, body).then((r) => r.data.experiment),
  grid: (id: string, body: { grid: Record<string, (string | number)[]>; seeds?: number[]; assignee?: string }) =>
    http.post<{ experiments: Experiment[] }>(`/experiments/${id}/grid`, body).then((r) => r.data.experiments),
  link: (id: string, parentId: string) =>
    http.post<{ experiment: Experiment }>(`/experiments/${id}/links`, { parentId }).then((r) => r.data.experiment),
  deleteExperiment: (id: string) => http.delete(`/experiments/${id}`),

  search: (projectId: string, p: SearchParams) => {
    const params: Record<string, string> = {}
    for (const [k, v] of Object.entries(p)) {
      if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue
      params[k] = Array.isArray(v) ? v.join(',') : String(v)
    }
    return http.get<{ results: SearchResult[] }>(`/projects/${projectId}/search`, { params }).then((r) => r.data.results)
  },
  exportFile: async (projectId: string, format: 'json' | 'csv' | 'md', root?: string) => {
    const r = await http.get<Blob>(`/projects/${projectId}/export`, {
      params: { format, ...(root ? { root } : {}) },
      responseType: 'blob',
    })
    const cd = String(r.headers['content-disposition'] ?? '')
    const name = /filename="?([^";]+)"?/.exec(cd)?.[1] ?? `experiments.${format}`
    return { blob: r.data, name }
  },
  importFiles: (projectId: string, files: File[]) => {
    const fd = new FormData()
    files.forEach((f) => fd.append('files', f))
    return http.post<{ imported: number }>(`/projects/${projectId}/import`, fd).then((r) => r.data)
  },
}
