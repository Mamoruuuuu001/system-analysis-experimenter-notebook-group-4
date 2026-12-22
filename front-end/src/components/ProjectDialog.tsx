import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Trash2, Upload, X } from 'lucide-react'
import { Dialog, DialogBody, DialogContent, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { Field, Input, Textarea } from './ui/input'
import { ProjectCover } from './common'
import { useDeleteProject, useSaveProject } from '@/hooks/queries'
import { api, errorMessage } from '@/lib/api'
import type { ProjectSummary } from '@/lib/types'
import { cn, PROJECT_COLORS } from '@/lib/utils'
import { toast } from './toast'

const MAX_COVER = 5 * 1024 * 1024
const COVER_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

/** Create a project, or manage one: details, cover image, and delete. */
export function ProjectDialog({ open, onOpenChange, project }: {
  open: boolean; onOpenChange: (o: boolean) => void; project?: ProjectSummary
}) {
  const save = useSaveProject()
  const del = useDeleteProject()
  const qc = useQueryClient()
  const nav = useNavigate()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [dueDate, setDueDate] = React.useState('')
  const [color, setColor] = React.useState(PROJECT_COLORS[0])
  const [file, setFile] = React.useState<File | null>(null)
  const [preview, setPreview] = React.useState<string | null>(null)
  const [removeCover, setRemoveCover] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [dragging, setDragging] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setName(project?.name ?? '')
    setDescription(project?.description ?? '')
    setDueDate(project?.dueDate ? project.dueDate.slice(0, 10) : '')
    setColor(project?.color ?? PROJECT_COLORS[0])
    setFile(null)
    setRemoveCover(false)
    setConfirmDelete(false)
  }, [open, project])

  React.useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const pick = (f?: File | null) => {
    if (!f) return
    if (!COVER_TYPES.includes(f.type)) return toast.error('Unsupported image', 'Use a PNG, JPEG, WebP or GIF.')
    if (f.size > MAX_COVER) return toast.error('Image too large', 'The cover must be 5 MB or smaller.')
    setFile(f)
    setRemoveCover(false)
  }

  const coverUrl = preview ?? (removeCover ? null : project?.coverUrl ?? null)
  const hasCover = !!coverUrl

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const p = await save.mutateAsync({ id: project?.id, body: { name: name.trim(), description: description.trim(), dueDate: dueDate || null, color } })
      if (file) await api.uploadCover(p.id, file)
      else if (removeCover && project?.coverUrl) await api.removeCover(p.id)
      await qc.invalidateQueries({ queryKey: ['projects'] })
      toast.success(project ? 'Project updated' : 'Project created', p.name)
      onOpenChange(false)
      if (!project) nav(`/p/${p.id}/experiments`)
    } catch (err) {
      toast.error('Could not save project', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = () => project && del.mutate(project.id, {
    onSuccess: () => { toast.success('Project deleted', project.name); onOpenChange(false); nav('/projects') },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  })

  if (confirmDelete && project) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={`Delete ${project.name}?`} description="All its experiments and Markdown files are removed. This cannot be undone." className="sm:max-w-md">
          <DialogBody>
            <p className="text-sm text-muted-foreground">{project.counts.total} experiments{project.coverUrl ? ' and the cover image' : ''} will be deleted.</p>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Back</Button>
            <Button className="bg-red-600 hover:bg-red-700" disabled={del.isPending} onClick={doDelete}>{del.isPending ? 'Deleting…' : 'Delete project'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={project ? 'Edit project' : 'New project'} description={project ? 'Change the details, cover image, or delete the project.' : 'Each project keeps its experiments in its own folder.'} className="sm:max-w-xl">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">Cover image</p>
              <div
                className={cn('group relative aspect-[16/7] overflow-hidden rounded-lg border bg-muted transition', dragging && 'ring-2 ring-primary ring-offset-2')}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]) }}
              >
                <ProjectCover project={{ name: name || 'P', color, coverUrl }} />
                <div className="absolute inset-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/50 via-black/0 p-3">
                  <p className="text-xs font-medium text-white/90 drop-shadow">{hasCover ? (file ? file.name : 'Uploaded cover') : 'No image yet, a pattern is shown'}</p>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                      {hasCover ? <Upload /> : <ImagePlus />} {hasCover ? 'Change' : 'Upload image'}
                    </Button>
                    {hasCover && (
                      <Button type="button" size="sm" variant="secondary" aria-label="Remove cover image" onClick={() => { setFile(null); setRemoveCover(true) }}>
                        <X />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <input ref={fileRef} type="file" accept={COVER_TYPES.join(',')} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
              <p className="mt-1.5 text-xs text-muted-foreground">PNG, JPEG, WebP or GIF, up to 5 MB. Drag an image here or use the button. A wide image (16:9) looks best.</p>
            </div>
            <Field label="Project name" htmlFor="pname">
              <Input id="pname" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="e.g. CNN-CIFAR10" autoFocus={!project} />
            </Field>
            <Field label="Description" htmlFor="pdesc">
              <Textarea id="pdesc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What is this project about?" className="min-h-[72px]" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Due date" htmlFor="pdue">
                <Input id="pdue" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </Field>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">Accent colour</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Project color">
                  {PROJECT_COLORS.map((c) => (
                    <button
                      type="button" key={c} role="radio" aria-checked={color === c} aria-label={c}
                      onClick={() => setColor(c)}
                      className={cn('size-7 rounded-md ring-offset-2 transition', color === c && 'ring-2 ring-primary')}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            {project && (
              <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-red-700">Delete project</p>
                  <p className="text-xs text-red-700/80">Removes all {project.counts.total} experiments and their files.</p>
                </div>
                <Button type="button" variant="danger" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete project</Button>
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!name.trim() || busy}>{busy ? 'Saving…' : project ? 'Save changes' : 'Create project'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
