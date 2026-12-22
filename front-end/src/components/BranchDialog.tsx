import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog, DialogBody, DialogContent, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { Field, Input, Textarea } from './ui/input'
import { Segmented } from './ui/tabs'
import { ParamEditor, rowsFrom, rowsToParams, type ParamRow } from './ParamEditor'
import { useBranch, useCreateExperiment, useExperiments } from '@/hooks/queries'
import { errorMessage } from '@/lib/api'
import type { Experiment } from '@/lib/types'
import { toast } from './toast'

export function useAssignees(pid?: string) {
  const { data } = useExperiments(pid)
  return React.useMemo(() => {
    const set = new Set<string>()
    data?.forEach((e) => e.assignee && set.add(e.assignee))
    return [...set]
  }, [data])
}

/**
 * Branch from a parent (inherits parameters) or, without a parent, create a new root experiment.
 */
export function BranchDialog({ open, onOpenChange, parent, projectId, onCreated }: {
  open: boolean; onOpenChange: (o: boolean) => void; parent?: Experiment | null; projectId: string
  onCreated?: (e: Experiment) => void
}) {
  const nav = useNavigate()
  const branch = useBranch(projectId)
  const create = useCreateExperiment(projectId)
  const assignees = useAssignees(projectId)
  const [title, setTitle] = React.useState('')
  const [assignee, setAssignee] = React.useState('')
  const [seed, setSeed] = React.useState('')
  const [version, setVersion] = React.useState('')
  const [algorithm, setAlgorithm] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [rows, setRows] = React.useState<ParamRow[]>([])

  React.useEffect(() => {
    if (!open) return
    setTitle('')
    setAssignee(parent?.assignee ?? '')
    setSeed(parent?.seed != null ? String(parent.seed) : '42')
    setVersion(parent?.version ?? '')
    setAlgorithm(parent?.algorithm ?? '')
    setNotes('')
    setRows(parent ? rowsFrom(parent.parameters) : [])
  }, [open, parent])

  const pending = branch.isPending || create.isPending
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const body = {
      title: title.trim(), assignee: assignee || undefined, seed: seed === '' ? null : Number(seed),
      version: version || undefined, algorithm: algorithm || undefined, notes: notes || undefined,
      parameters: rowsToParams(rows),
    }
    const done = (exp: Experiment) => {
      toast.success(parent ? 'Branch created' : 'Experiment created', `${exp.code} ${exp.title} is Planned.`)
      onOpenChange(false)
      onCreated?.(exp)
    }
    const fail = (err: unknown) => toast.error('Could not create experiment', errorMessage(err))
    if (parent) branch.mutate({ id: parent.id, body }, { onSuccess: done, onError: fail })
    else create.mutate(body, { onSuccess: done, onError: fail })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={parent ? `Branch from ${parent.code}` : 'New experiment'}
        description={parent ? 'Parent parameters are inherited. Change or add what you need.' : 'Start a new root experiment for this project.'}
      >
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="space-y-4">
            {parent && (
              <Segmented
                value="single"
                onChange={(v) => { if (v === 'grid') { onOpenChange(false); nav(`/p/${projectId}/grid/${parent.id}`) } }}
                options={[{ value: 'single', label: 'Single branch' }, { value: 'grid', label: 'Grid search (many branches)' }]}
                className="w-full sm:w-auto [&>button]:flex-1"
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Experiment title" htmlFor="btitle">
                <Input id="btitle" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Crop and flip augmentation" autoFocus />
              </Field>
              <Field label="Assigned to" htmlFor="bassignee">
                <Input id="bassignee" list="assignees" value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Researcher" />
                <datalist id="assignees">{assignees.map((a) => <option key={a} value={a} />)}</datalist>
              </Field>
              <Field label="Random seed" htmlFor="bseed">
                <Input id="bseed" inputMode="numeric" value={seed} onChange={(e) => setSeed(e.target.value.replace(/[^\d-]/g, ''))} />
              </Field>
              <Field label="Software version" htmlFor="bver">
                <Input id="bver" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="v1.0.0" />
              </Field>
              {!parent && (
                <Field label="Algorithm" htmlFor="balgo" className="sm:col-span-2">
                  <Input id="balgo" value={algorithm} onChange={(e) => setAlgorithm(e.target.value)} placeholder="e.g. ResNet-18, SGD" />
                </Field>
              )}
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">Parameters</p>
                {parent && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-changed">Magenta</span> = changed, <span className="font-semibold text-primary">blue</span> = new
                  </p>
                )}
              </div>
              <ParamEditor rows={rows} onChange={setRows} showParent={!!parent} />
            </div>
            <Field label="Plan / notes" htmlFor="bnotes">
              <Textarea id="bnotes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="min-h-[64px]" placeholder="What do you want to test?" />
            </Field>
            <div className="flex items-center gap-3 rounded-md bg-muted px-3 py-2.5 text-[13px]">
              <span className="rounded border bg-card px-1.5 py-0.5 text-xs font-medium">Planned</span>
              The new node is created as Planned. Results are filled in after it runs.
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!title.trim() || pending}>{pending ? 'Creating…' : parent ? 'Create branch' : 'Create experiment'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

