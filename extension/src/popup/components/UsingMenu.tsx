import { resumeLabel, uploadedNote, usingLine } from '../../lib/resume-file'
import { inListOrder } from '../../lib/resumes'
import type { ResumeData } from '../../types'
import { Menu } from './DownloadMenu'

export default function UsingMenu({ resumes, value, onPick, onManage }: {
  resumes: ResumeData[]
  value: ResumeData
  onPick: (resume: ResumeData) => void
  onManage: () => void
}) {
  if (resumes.length === 1) return <button type="button" className="upload-link using-line" title="Open the Resume tab" onClick={onManage}>{usingLine(value)}</button>
  return (
    <div className="using-menu">
      <Menu
        className="upload-link using-line"
        label={`${usingLine(value)}. Switch resume`}
        options={[
          ...inListOrder(resumes).map((r) => ({ label: resumeLabel(r), note: uploadedNote(r), checked: r === value, onSelect: () => onPick(r) })),
          { label: 'Add or manage resumes', onSelect: onManage },
        ]}
      >
        <span className="using-name">{usingLine(value)}</span>
      </Menu>
    </div>
  )
}
