import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type BranchInput, type ExperimentPatch, type SearchParams } from '@/lib/api'
import type { NodeStatus } from '@/lib/types'

export const qk = {
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  experiments: (pid: string) => ['experiments', pid] as const,
  experiment: (id: string) => ['experiment', id] as const,
  search: (pid: string, p: SearchParams) => ['search', pid, p] as const,
}

export const useProjects = () => useQuery({ queryKey: qk.projects, queryFn: api.projects })
export const useProject = (id?: string) =>
  useQuery({ queryKey: qk.project(id ?? ''), queryFn: () => api.project(id!), enabled: !!id })
export const useExperiments = (pid?: string) =>
  useQuery({ queryKey: qk.experiments(pid ?? ''), queryFn: () => api.experiments(pid!), enabled: !!pid })
export const useExperiment = (id?: string) =>
  useQuery({ queryKey: qk.experiment(id ?? ''), queryFn: () => api.experiment(id!), enabled: !!id })
export const useSearch = (pid: string | undefined, p: SearchParams, enabled = true) =>
  useQuery({ queryKey: qk.search(pid ?? '', p), queryFn: () => api.search(pid!, p), enabled: !!pid && enabled })

/** Invalidate everything that depends on a project's experiments. */
function useInvalidateProject() {
  const qc = useQueryClient()
  return (pid?: string) => {
    qc.invalidateQueries({ queryKey: ['projects'] })
    if (pid) qc.invalidateQueries({ queryKey: qk.experiments(pid) })
    qc.invalidateQueries({ queryKey: ['experiment'] })
    qc.invalidateQueries({ queryKey: ['search'] })
  }
}

export function useUpdateExperiment(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ExperimentPatch }) => api.updateExperiment(id, patch),
    onSuccess: () => inv(pid),
  })
}

export function useTransition(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: ({ id, to }: { id: string; to: NodeStatus }) => api.transition(id, to),
    onSuccess: () => inv(pid),
  })
}

export function useBranch(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: BranchInput }) => api.branch(id, body),
    onSuccess: () => inv(pid),
  })
}

export function useCreateExperiment(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: (body: BranchInput & { parentIds?: string[] }) => api.createExperiment(pid!, body),
    onSuccess: () => inv(pid),
  })
}

export function useGrid(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.grid>[1] }) => api.grid(id, body),
    onSuccess: () => inv(pid),
  })
}

export function useDeleteExperiment(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({ mutationFn: (id: string) => api.deleteExperiment(id), onSuccess: () => inv(pid) })
}

export function useLink(pid?: string) {
  const inv = useInvalidateProject()
  return useMutation({
    mutationFn: ({ id, parentId }: { id: string; parentId: string }) => api.link(id, parentId),
    onSuccess: () => inv(pid),
  })
}

export function useSaveProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Parameters<typeof api.createProject>[0] }) =>
      id ? api.updateProject(id, body) : api.createProject(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export function useDeleteProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.deleteProject(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}
