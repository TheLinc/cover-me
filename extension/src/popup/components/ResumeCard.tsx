import { useState, type ReactNode } from 'react'
import { MAX_RESUME_CHARS } from '../../lib/ai/resume-parse'
import { downloadStoredFile, resumeLabel, storedFile } from '../../lib/resume-file'
import type { ParsedResume, ResumeData } from '../../types'
import { Menu } from './DownloadMenu'
import { DownloadIcon, FileTypeIcon, MoreIcon, RegenerateIcon } from './icons'

function formatAge(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
}

function parsedSummary(p: ParsedResume): string {
  return [
    `${p.experience.length} experience ${p.experience.length === 1 ? 'entry' : 'entries'}`,
    p.projects?.length ? `${p.projects.length} ${p.projects.length === 1 ? 'project' : 'projects'}` : null,
    `${p.education.length} ${p.education.length === 1 ? 'education entry' : 'education entries'}`,
    p.skills ? 'skills' : null,
    p.certifications?.length ? `${p.certifications.length} cert${p.certifications.length === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(' · ')
}

export default function ResumeCard({ resume, selected, only, saved, accountMode, slot, onSelect, onReplace, onRename, onRemove, children }: {
  resume: ResumeData
  selected: boolean
  only: boolean
  saved: boolean
  accountMode: boolean
  slot: string
  onSelect: () => void
  onReplace: () => void
  onRename: (name: string) => void
  onRemove: () => Promise<void>
  children?: ReactNode
}) {
  const [asking, setAsking] = useState<'name' | 'remove' | null>(null)
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState(false)
  const label = resumeLabel(resume)
  const kept = storedFile(resume)
  const download = () => { if (kept) void downloadStoredFile(kept.id, resume.filename) }
  const Row = only ? 'div' : 'label'
  const menu = (trigger: ReactNode, className = 'btn btn-secondary btn-sm') => (
    <Menu
      className={className}
      label={`More for ${label}`}
      options={[
        ...(!only && kept ? [{ label: 'Download', onSelect: download }] : []),
        ...(!only ? [{ label: 'Replace', onSelect: onReplace }] : []),
        { label: 'Rename', onSelect: () => { setName(resume.name ?? ''); setAsking('name') } },
        { label: 'Remove', onSelect: () => setAsking('remove') },
      ]}
    >
      {trigger}
    </Menu>
  )

  return (
    <section className={`resume-card${only ? '' : ' resume-pick'}${selected && !only ? ' selected' : ''}${slot}`} aria-label={label}>
      <div className="resume-head">
        <Row className="resume-row">
          {!only && <input type="radio" name="resume" aria-label={label} checked={selected} onChange={onSelect} />}
          <FileTypeIcon filename={resume.filename} />
          <div className="resume-info">
            <div className="resume-name" title={label}>{label}</div>
            {resume.name && <div className="resume-meta resume-file">{resume.filename}</div>}
            <div className="resume-meta">
              Updated {formatAge(resume.updatedAt)}{only && ` · ~${Math.round(resume.text.length / 5)} words`}
            </div>
            {only && resume.parsed && (
              <div className="resume-sections">{parsedSummary(resume.parsed)}</div>
            )}
            {resume.signedOutUpload && accountMode && (
              <div className="hint hint-tight">Added while signed out, so it isn&apos;t in your account yet. Upload it again to use it for letters.</div>
            )}
            {/* The letter and parse prompts read only this much (lib/ai/letter.ts, lib/ai/resume-parse.ts) (#31). */}
            {resume.text.length > MAX_RESUME_CHARS && (
              <div className="hint hint-tight">Only the first {MAX_RESUME_CHARS.toLocaleString('en-US')} characters (about {Math.round(MAX_RESUME_CHARS / 5).toLocaleString('en-US')} words) are used. Shorten your resume so letters and tailored resumes include everything.</div>
            )}
          </div>
          {only && saved && (
            <span className="success-badge">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Saved
            </span>
          )}
        </Row>
        {!only && menu(<MoreIcon />, 'btn btn-ghost btn-sm resume-more')}
      </div>
      {asking === 'name' ? (
        <form className="resume-ask" onSubmit={(e) => { e.preventDefault(); onRename(name); setAsking(null) }}>
          <input
            className="form-input"
            aria-label={`Name for ${resume.filename}`}
            placeholder={resume.filename}
            maxLength={100}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setAsking(null) }}
          />
          <div className="resume-actions">
            <button className="btn btn-primary btn-sm">Save name</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsking(null)}>Cancel</button>
          </div>
        </form>
      ) : asking === 'remove' ? (
        <div className="resume-ask" role="group" aria-label={`Remove ${label}?`}>
          <p>Remove this resume? Letters and tailored resumes made from it stay.</p>
          <div className="resume-actions">
            <button type="button" className="btn btn-danger btn-sm" autoFocus disabled={removing} onClick={() => { setRemoving(true); void onRemove().finally(() => { setRemoving(false); setAsking(null) }) }}>{removing ? 'Removing…' : 'Remove'}</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={removing} onClick={() => setAsking(null)}>Keep it</button>
          </div>
        </div>
      ) : only && (
        <div className="resume-actions">
          {kept && (
            <button type="button" className="btn btn-secondary btn-sm" aria-label={`Download ${resume.filename}`} onClick={download}>
              <DownloadIcon />Download
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onReplace}>
            <RegenerateIcon />Replace
          </button>
          {menu('More')}
        </div>
      )}
      {children}
    </section>
  )
}
