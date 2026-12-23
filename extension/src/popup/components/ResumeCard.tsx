import { useState } from 'react'
import { MAX_RESUME_CHARS } from '../../lib/ai/resume-parse'
import { downloadStoredFile, resumeLabel, storedFile } from '../../lib/resume-file'
import type { ParsedResume, ResumeData } from '../../types'
import { Menu } from './DownloadMenu'
import { DownloadIcon, FileTypeIcon, RegenerateIcon } from './icons'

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

export default function ResumeCard({ resume, selected, only, saved, accountMode, slot, onSelect, onReplace, onRename, onRemove }: {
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
}) {
  const [asking, setAsking] = useState<'name' | 'remove' | null>(null)
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState(false)
  const label = resumeLabel(resume)
  const kept = storedFile(resume)
  const download = () => { if (kept) void downloadStoredFile(kept.id, resume.filename) }
  const badge = saved ? 'Saved' : 'Selected'

  return (
    <section className={`resume-card${selected && !only ? ' selected' : ''}${slot}`} aria-label={label}>
      <div className="resume-row">
        <FileTypeIcon filename={resume.filename} />
        <div className="resume-info">
          <div className="resume-name" title={label}>{label}</div>
          {resume.name && <div className="resume-meta resume-file">{resume.filename}</div>}
          <div className="resume-meta">
            Updated {formatAge(resume.updatedAt)} · ~{Math.round(resume.text.length / 5)} words
          </div>
          {selected && resume.parsed && (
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
        {selected && (saved || !only) && (
          <span className="success-badge">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {badge}
          </span>
        )}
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
      ) : (
        <div className="resume-actions">
          {!selected && <button type="button" className="btn btn-secondary btn-sm" aria-label={`Use ${label}`} onClick={onSelect}>Use this one</button>}
          {selected && kept && (
            <button type="button" className="btn btn-secondary btn-sm" aria-label={`Download ${resume.filename}`} onClick={download}>
              <DownloadIcon />Download
            </button>
          )}
          {selected && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onReplace}>
              <RegenerateIcon />Replace
            </button>
          )}
          <Menu
            className="btn btn-secondary btn-sm"
            label={`More for ${label}`}
            options={[
              ...(!selected && kept ? [{ label: 'Download', onSelect: download }] : []),
              ...(!selected ? [{ label: 'Replace', onSelect: onReplace }] : []),
              { label: 'Rename', onSelect: () => { setName(resume.name ?? ''); setAsking('name') } },
              { label: 'Remove', onSelect: () => setAsking('remove') },
            ]}
          >
            More
          </Menu>
        </div>
      )}
    </section>
  )
}
