import { useEffect, useState } from 'react'
import { groupLocalHistory, historyDate, jobKey, jobMadeLine, type JobGroup } from '../../lib/history'
import { getHistory, getTailoredHistory } from '../../lib/storage'
import { CompanyLogo } from './PostingCard'

export function useLocalJobs(): JobGroup[] {
  const [groups, setGroups] = useState<JobGroup[]>([])
  useEffect(() => {
    const load = () => void Promise.all([getHistory(), getTailoredHistory()]).then(([l, t]) => setGroups(groupLocalHistory(l, t)))
    load()
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && ('history' in changes || 'tailoredHistory' in changes)) load()
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])
  return groups
}

const name = (g: JobGroup) => (g.company !== 'Unknown Company' && g.company ? g.company : g.title)
export const JobTile = ({ group }: { group: JobGroup }) => <CompanyLogo logo={group.logo} name={name(group)} className="recent-logo" />

export default function RecentJobs({ groups, onOpen }: { groups: JobGroup[]; onOpen: (job?: string) => void }) {
  if (!groups.length) return null
  return (
    <section className="recent" aria-labelledby="recent-heading">
      <div className="recent-head">
        <h2 className="recent-heading" id="recent-heading">Recent</h2>
        {groups.length > 3 && <button type="button" className="text-button" onClick={() => onOpen()}>View all ({groups.length})</button>}
      </div>
      {groups.slice(0, 3).map((g) => (
        <button type="button" key={g.key} className="recent-row" onClick={() => onOpen(jobKey(g))}>
          <JobTile group={g} />
          <span className="recent-text">
            <span className="recent-job">{g.title || 'Unknown Role'}</span>
            <span className="recent-meta">{[g.company !== 'Unknown Company' && g.company, jobMadeLine(g)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="recent-when">{historyDate(g.latestAt)}</span>
        </button>
      ))}
    </section>
  )
}

function onDay(iso: string): string {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? 'today' : `on ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
}

export function MadeBefore({ group, onOpen }: { group: JobGroup; onOpen: (job: string) => void }) {
  const made = group.coverLetters.length ? 'wrote a letter' : 'tailored your resume'
  return (
    <div className="made-before">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
      </svg>
      <span>You already {made} for this job {onDay(group.latestAt)}. A new one counts as another generation.</span>
      <button type="button" className="text-button" onClick={() => onOpen(jobKey(group))}>Open it</button>
    </div>
  )
}
