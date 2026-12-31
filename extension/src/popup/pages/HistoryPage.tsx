import { useEffect, useRef, useState } from 'react'
import { currentTier, ensureValidSession, fetchApplicationsFromBackend, fetchSavedJobs, recordUse, refreshTier, uploadLocalHistory, UploadError, type UseAction, type UseKind } from '../../lib/auth'
import { downloadCoverLetterPdf } from '../../lib/pdf/cover-letter'
import { downloadTailoredResumePdf } from '../../lib/pdf/resume'
import { openResumeEditor } from '../../lib/resume-edit'
import { downloadStoredFile, fromLine } from '../../lib/resume-file'
import { accountUpdates, capWarning, cardKeyOf, checkSavedJobs, filterGroups, groupLocalHistory, jobKey, groupsFromApplications, historyDate, notHeld, ownedBy, ownPending, unclaimed, uploadMessage, uploadSummary, withLocalOnly, withSources, type JobGroup, type SavedPosting } from '../../lib/history'
import { deleteFromHistory, deleteFromTailoredHistory, getDesignHashes, getHistory, getMode, getResumes, getTailoredHistory, getUploadAsked, isDeleteWarningOff, markUploadAsked, setEntryAccounts, setSavedJobs, turnOffDeleteWarning } from '../../lib/storage'
import type { AuthSession, CoverLetter, CoverLetterEntry, ResumeSource, TailoredHistoryEntry } from '../../types'
import DashboardLink from '../components/DashboardLink'
import DeleteQuestion from '../components/DeleteQuestion'
import DownloadMenu from '../components/DownloadMenu'
import { JobTile } from '../components/RecentJobs'
import ReviewAsk from '../components/ReviewAsk'
import { EditIcon, SyncIcon } from '../components/icons'
import UpgradePrompt from '../components/UpgradePrompt'
import WhatChanged from '../components/WhatChanged'
import { downloadResumeWord, uploadDesignIfPro } from '../../lib/design'
import { DELETE_PORT, UNDO_MS, type DeletePortMessage, type DeleteResult } from '../../background/delete'


export default function HistoryPage({ openJob }: { openJob?: string }) {
  const [groups, setGroups] = useState<JobGroup[]>([])
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [postingShown, setPostingShown] = useState<Record<string, boolean>>({})
  const toggled = useRef(false)
  const firstCard = useRef<string | null>(null)
  const asked = openJob ? groups.find((g) => jobKey(g) === openJob) : undefined
  if (asked && firstCard.current === null) firstCard.current = asked.key
  const cardKey = (g: JobGroup) => cardKeyOf(g, groups, asked, firstCard.current)
  const askedCard = asked && cardKey(asked)
  useEffect(() => {
    if (!askedCard || toggled.current) return
    setExpandedKey(askedCard)
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    requestAnimationFrame(() => document.getElementById(`job-${askedCard}`)?.scrollIntoView({ block: 'nearest', behavior }))
  }, [askedCard])
  // A card stays mounted once opened so it can shrink shut instead of vanishing (#342).
  const opened = useRef(new Set<string>()).current
  const [deleting, setDeleting] = useState<{ key: string; undo: boolean }[]>([])
  // null until History knows the account and its plan: before that, a delete could miss the account's job or lose its Undo (#682).
  const [warnsOnDelete, setWarnsOnDelete] = useState<boolean | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const portRef = useRef<chrome.runtime.Port | null>(null)
  const [designHashes, setDesignHashes] = useState<string[]>([])
  useEffect(() => { void getDesignHashes().then(setDesignHashes) }, [])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [reviewFor, setReviewFor] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [isProMode, setIsProMode] = useState(false)
  const [olderOnServer, setOlderOnServer] = useState(false)
  const [filter, setFilter] = useState('')
  const [capText, setCapText] = useState<string | null>(null)
  // asked: this account already answered the save prompt, so only the Sync button shows (#24).
  const [upload, setUpload] = useState<{ count: number; asked: boolean } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadNote, setUploadNote] = useState<{ text: string; error: boolean } | null>(null)
  const sessionRef = useRef<AuthSession | null>(null)

  useEffect(() => {
    load()
    return () => portRef.current?.disconnect()
  }, [])

  async function removeWithDeletedJobs(session: AuthSession, which: (e: CoverLetter | TailoredHistoryEntry) => boolean) {
    const mine = (e: CoverLetter | TailoredHistoryEntry) => ownedBy(session.user.id)(e) && which(e)
    // Read before the account's list, so a letter finished in between isn't taken for one whose job is gone (#682).
    const [letters, tailored] = [(await getHistory()).filter(mine), (await getTailoredHistory()).filter(mine)]
    if (letters.length + tailored.length === 0) return
    const [jobs, resumes] = await Promise.all([fetchSavedJobs(session.access_token), getResumes()])
    const [l, t] = [checkSavedJobs(letters, jobs, session.user.id, resumes), checkSavedJobs(tailored, jobs, session.user.id, resumes)]
    await deleteFromHistory(...l.deleted)
    await deleteFromTailoredHistory(...t.deleted)
    await setSavedJobs({ ...l.savedJobs, ...t.savedJobs })
  }

  // Pro users before 1.3.0 saved their letters under the same IDs, so the server says which it holds (#24).
  // One it held once and no longer does was deleted on the dashboard (#682).
  async function localOnlyAfterCheck(session: AuthSession): Promise<{ letters: CoverLetter[]; tailored: TailoredHistoryEntry[] } | null> {
    const [letters, tailored] = await Promise.all([getHistory(), getTailoredHistory()])
    const l = letters.filter(ownedBy(session.user.id))
    const t = tailored.filter(ownedBy(session.user.id))
    if (l.length + t.length === 0) return { letters: [], tailored: [] }
    try {
      const result = await uploadLocalHistory(session.access_token, l, t, true)
      const checked = { letters: notHeld(l, result.letters, session.user.id), tailored: notHeld(t, result.tailored, session.user.id) }
      await deleteFromHistory(...checked.letters.deleted.map((e) => e.id))
      await deleteFromTailoredHistory(...checked.tailored.deleted.map((e) => e.id))
      await setEntryAccounts(accountUpdates({ letters: l.map((e) => e.id), tailored: t.map((e) => e.id) }, result, session.user.id, true))
      return { letters: checked.letters.localOnly, tailored: checked.tailored.localOnly }
    } catch {
      return null
    }
  }

  // Made while this account was Pro, so always meant for it: retried without asking (#24).
  async function retryOwn(session: AuthSession, local: { letters: CoverLetter[]; tailored: TailoredHistoryEntry[] }) {
    const own = ownPending(local.letters, local.tailored, session.user.id)
    if (own.letters.length + own.tailored.length === 0) return { ...local, saved: false }
    try {
      const result = await uploadLocalHistory(session.access_token, own.letters, own.tailored)
      const submitted = { letters: own.letters.map((e) => e.id), tailored: own.tailored.map((e) => e.id) }
      await setEntryAccounts(accountUpdates(submitted, result, session.user.id, false))
      // Settled includes entries another account already holds, not only this one (#24).
      const failed = new Set(result.failed)
      const settled = new Set([...submitted.letters, ...submitted.tailored].filter((id) => !failed.has(id)))
      return {
        letters: local.letters.filter((e) => !settled.has(e.id)),
        tailored: local.tailored.filter((e) => !settled.has(e.id)),
        saved: result.letters.length + result.tailored.length > 0,
      }
    } catch {
      return { ...local, saved: false }
    }
  }

  async function saveLocal() {
    if (uploading) return
    setUploadNote(null)
    setUploading(true)
    setAsking(null)
    let session: AuthSession | null = null
    try {
      session = await ensureValidSession()
      if (!session) {
        setUploadNote({ text: 'Sign in again in Settings to save them.', error: true })
        return
      }
      await markUploadAsked(session.user.id)
      const [letters, tailored] = await Promise.all([getHistory(), getTailoredHistory()])
      const l = letters.filter(unclaimed(session.user.id))
      const t = tailored.filter(unclaimed(session.user.id))
      const result = await uploadLocalHistory(session.access_token, l, t)
      await setEntryAccounts(accountUpdates({ letters: l.map((e) => e.id), tailored: t.map((e) => e.id) }, result, session.user.id, false))
      setUploadNote({ text: uploadMessage(uploadSummary(l, t, result)), error: false })
      await load()
    } catch (err) {
      if (session && err instanceof UploadError && err.status === 403) {
        setUpload(null)
        await refreshTier(session)
      } else {
        setUploadNote({ text: "Couldn't save them. Check your connection and try again.", error: true })
      }
    } finally {
      setUploading(false)
    }
  }

  async function notNow() {
    if (sessionRef.current) await markUploadAsked(sessionRef.current.user.id)
    setUpload((u) => u && { ...u, asked: true })
  }

  async function load() {
    const [letters, tailored] = await Promise.all([getHistory(), getTailoredHistory()])
    setGroups(groupLocalHistory(letters, tailored))

    const [mode, session] = await Promise.all([getMode(), ensureValidSession()])
    sessionRef.current = mode === 'hosted' ? session : null
    const warns = !!sessionRef.current && !(await isDeleteWarningOff(sessionRef.current.user.id))

    // A tier that isn't Pro is checked with the server first, so someone who just paid gets the Pro view (#181).
    const tier = mode === 'hosted' && session ? await currentTier(session) : null
    setWarnsOnDelete(warns)
    if (tier === 'hosted_free' && capWarning(letters.length, tailored.length)) {
      // Counted again: the user may have deleted something during the check. (#181)
      const [l, t] = await Promise.all([getHistory(), getTailoredHistory()])
      setCapText(capWarning(l.length, t.length))
    }

    if (tier === 'hosted_free' && session) {
      await removeWithDeletedJobs(session, () => true).catch(() => {})
      const [l, t] = await Promise.all([getHistory(), getTailoredHistory()])
      setGroups(groupLocalHistory(l, t))
      setCapText(capWarning(l.length, t.length))
    }

    if (tier !== 'hosted_pro' || !session) return
    // Resumes saved from here may have been tailored in a Word file the
    // account doesn't have yet; the dashboard needs it to keep their design (#181).
    void uploadDesignIfPro(session)

    setIsProMode(true)
    setSyncing(true)
    try {
      const [allLetters, allTailored] = await Promise.all([getHistory(), getTailoredHistory()])
      const fetched = await fetchApplicationsFromBackend(session.access_token)
      setOlderOnServer(fetched.hasMore)
      let server = withSources(groupsFromApplications(fetched.applications), allLetters, allTailored)
      setGroups(server)
      // Files not saved to the account go with their job too, or the upload below would add it again (#682).
      await removeWithDeletedJobs(session, (e) => !e.account).catch(() => {})
      const checked = await localOnlyAfterCheck(session)
      if (checked) {
        const local = await retryOwn(session, checked)
        if (local.saved) {
          const again = await fetchApplicationsFromBackend(session.access_token)
          setOlderOnServer(again.hasMore)
          server = withSources(groupsFromApplications(again.applications), allLetters, allTailored)
        }
        setGroups(withLocalOnly(server, local.letters, local.tailored, session.user.id))
        const count = groupLocalHistory(local.letters, local.tailored).length
        setUpload(count > 0 ? { count, asked: (await getUploadAsked()).includes(session.user.id) } : null)
      } else {
        setUpload(null)
      }
    } catch {
      // A stale cached Pro tier is refreshed now rather than on the next open (#24).
      const fresh = await refreshTier(session)
      if (fresh && fresh !== 'hosted_pro') setIsProMode(false)
    } finally {
      setSyncing(false)
    }
  }

  function deletePort(): chrome.runtime.Port {
    if (portRef.current) return portRef.current
    const port = chrome.runtime.connect({ name: DELETE_PORT })
    port.onMessage.addListener((result: DeleteResult) => void finishRef.current(result))
    port.onDisconnect.addListener(() => { portRef.current = null; setDeleting([]) })
    portRef.current = port
    return port
  }

  const finishRef = useRef(deleteFinished)
  finishRef.current = deleteFinished

  function clickDelete(group: JobGroup, clicks: number) {
    // The second click of a double-click on another card's Delete, which moved under the pointer (#682).
    if (clicks > 1) return
    if (!warnsOnDelete || group.localOnly) return startDelete(group)
    setAsking(group.key)
    requestAnimationFrame(() => document.getElementById(`job-${cardKey(group)}`)?.scrollIntoView({ block: 'nearest' }))
  }

  function cancelDelete(group: JobGroup) {
    setAsking(null)
    requestAnimationFrame(() => document.getElementById(`job-${cardKey(group)}`)?.querySelector<HTMLElement>('.job-card-delete')?.focus())
  }

  function confirmDelete(group: JobGroup, dontShowAgain: boolean) {
    setAsking(null)
    if (dontShowAgain && sessionRef.current) {
      setWarnsOnDelete(false)
      void turnOffDeleteWarning(sessionRef.current.user.id)
    }
    startDelete(group)
  }

  function startDelete(group: JobGroup) {
    const serverId = isProMode && group.id ? group.id : null
    // A card only in this browser leaves the account's job alone: deleting that would reach other computers, and it isn't asked about (#682).
    const account = group.localOnly ? null : sessionRef.current?.user.id ?? null
    const target = { key: group.key, account, serverId, job: { url: group.url, company: group.company, title: group.title } }
    const msg: DeletePortMessage = {
      schedule: serverId
        ? { ...target, coverLetterIds: group.coverLetters.map((c) => c.id), tailoredIds: group.tailoredResumes.map((t) => t.id) }
        : { ...target, coverLetterIds: group.localCoverLetterIds ?? [], tailoredIds: group.localTailoredIds ?? [] },
    }
    deletePort().postMessage(msg)
    setDeleteError(null)
    const started = { key: group.key, undo: true }
    setDeleting((d) => [...d, started])
    // Ends a little before the worker's timer, so an Undo click always reaches it first (#342).
    setTimeout(() => setDeleting((d) => d.map((x) => (x === started ? { ...x, undo: false } : x))), UNDO_MS - 500)
    if (expandedKey === cardKey(group)) setExpandedKey(null)
  }

  function undoDelete(group: JobGroup) {
    deletePort().postMessage({ cancel: group.key } satisfies DeletePortMessage)
    setDeleting((d) => d.filter((x) => x.key !== group.key))
  }

  async function deleteFinished({ key, error }: DeleteResult) {
    const group = groups.find((g) => g.key === key)
    setDeleting((d) => d.filter((x) => x.key !== key))
    if (error) {
      setDeleteError(`Couldn't delete ${group?.title || 'that application'}. ${error}`)
      return
    }
    setGroups((gs) => gs.filter((g) => g.key !== key))
    if (group && !(isProMode && group.id)) {
      // Deleting makes room: recount, so a showing prompt updates or goes. (#23)
      const [letters, tailored] = await Promise.all([getHistory(), getTailoredHistory()])
      setCapText((current) => current && capWarning(letters.length, tailored.length))
      if (isProMode) setUpload((u) => (u && u.count > 1 ? { ...u, count: u.count - 1 } : null))
    }
  }

  async function copyLetter(entry: CoverLetterEntry) {
    await navigator.clipboard.writeText(entry.letter)
    setCopiedId(entry.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const thenAsk = (id: string, kind: UseKind, use: UseAction, action: () => unknown) => async () => {
    await action()
    void recordUse(kind, use)
    setReviewFor(id)
  }

  function toggleCard(card: string, posting: boolean) {
    toggled.current = true
    setExpandedKey(expandedKey === card && !!postingShown[card] === posting ? null : card)
    setPostingShown((shown) => ({ ...shown, [card]: posting }))
  }

  function formatHostname(url: string) {
    try { return new URL(url).hostname.replace(/^www\./, '') }
    catch { return url }
  }

  function artifactCount(g: JobGroup) {
    const parts = []
    if (g.coverLetters.length) parts.push(`${g.coverLetters.length} cover letter${g.coverLetters.length !== 1 ? 's' : ''}`)
    if (g.tailoredResumes.length) parts.push(`${g.tailoredResumes.length} resume${g.tailoredResumes.length !== 1 ? 's' : ''}`)
    return parts.join(' · ') || 'No artifacts'
  }

  const totalJobs = groups.length - deleting.length
  const filterShown = groups.length > 8
  const filtering = filterShown && filter.trim() !== ''
  const shown = filtering ? filterGroups(groups, filter, (g) => deleting.some((d) => d.key === g.key)) : groups
  const syncLabel = upload ? `Sync ${upload.count}: save ${upload.count} application${upload.count === 1 ? '' : 's'} from this browser to your account` : undefined

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title-row">
          <h1 className="page-title">Applications</h1>
          <div className="title-actions">
            {upload && upload.asked && (
              <button className="btn btn-secondary btn-sm title-action" onClick={saveLocal} disabled={uploading || deleting.length > 0} aria-label={syncLabel} title={syncLabel}>
                <SyncIcon spinning={uploading} />
                Sync {upload.count}
              </button>
            )}
            {isProMode && (
              <DashboardLink className="btn btn-secondary btn-sm title-action" path="/dashboard/applications">
                Dashboard ↗
              </DashboardLink>
            )}
          </div>
        </div>
        <p className="page-subtitle">
          {syncing
            ? 'Syncing…'
            : totalJobs === 0
              ? 'No applications yet'
              : `${totalJobs} job${totalJobs !== 1 ? 's' : ''}`}
        </p>
      </div>

      {capText && (
        <div className="cap-prompt">
          <div className="warning-box">{capText}</div>
          <UpgradePrompt />
        </div>
      )}
      {upload && !upload.asked && (
        <div className="upload-prompt">
          <p className="upload-prompt-text">
            Save {upload.count} application{upload.count === 1 ? '' : 's'} from this browser to your account? They'll show on every device and on your dashboard, where you can search them.
          </p>
          <button className="btn btn-primary" onClick={saveLocal} disabled={uploading || deleting.length > 0}>
            {uploading ? 'Saving…' : 'Save to my account'}
          </button>
          <button className="btn btn-ghost" onClick={notNow} disabled={uploading}>Not now</button>
        </div>
      )}
      <div aria-live="polite">
        {uploadNote && <div className={uploadNote.error ? 'error-box' : 'notice-box'}>{uploadNote.text}</div>}
        {deleteError && <div className="error-box">{deleteError}</div>}
      </div>

      {filterShown && (
        <input
          type="search"
          className="form-input history-filter"
          aria-label="Filter applications"
          placeholder="Filter by job, company or site"
          value={filter}
          onChange={(e) => { setFilter(e.target.value); setAsking(null) }}
        />
      )}
      {filtering && olderOnServer && (
        <p className="hint history-filter-note">
          Only your newest 30 are here. <DashboardLink className="text-link" path="/dashboard/applications">Search them all on the dashboard</DashboardLink>
        </p>
      )}

      {groups.length > 0 && shown.length === 0 ? (
        <div className="history-empty">
          No applications match “{filter.trim()}”.
          <br />
          <button type="button" className="btn btn-secondary btn-sm history-filter-clear" onClick={() => setFilter('')}>Clear filter</button>
        </div>
      ) : groups.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
            </svg>
          </div>
          Generate a cover letter or tailor your resume<br />on a job posting to see it here.
        </div>
      ) : (
        <div className="history-list">
          {shown.map((group) => {
            const card = cardKey(group)
            const isExpanded = expandedKey === card
            const showsPosting = !!group.posting && !!postingShown[card]
            if (isExpanded) opened.add(card)
            const pending = deleting.find((x) => x.key === group.key)
            if (pending) return (
              <div key={card} className="job-card job-card-deleted" role="status">
                <span>{pending.undo ? 'Deleted' : 'Deleting'} {group.title || 'Unknown Role'}</span>
                {pending.undo && <button className="btn btn-secondary btn-sm" onClick={() => undoDelete(group)} autoFocus>Undo</button>}
              </div>
            )
            return (
              <div key={card} id={`job-${card}`} className={`job-card${card === askedCard ? ' job-card-arrived' : ''}`}>
                <div className="job-card-header">
                  <div className="job-card-top">
                  <JobTile group={group} />
                  <div className="job-card-heading">
                  <div className="job-card-title">{group.title || 'Unknown Role'}</div>
                  {group.company && group.company !== 'Unknown Company' && <div className="job-card-company">{group.company}</div>}
                  {group.url && (
                    <a className="history-item-url" href={group.url} target="_blank" rel="noreferrer" title={group.url}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                      {formatHostname(group.url)}
                    </a>
                  )}
                  </div>
                  </div>
                  <div className="job-card-footer">
                    <span className="job-card-counts">{artifactCount(group)}</span>
                    <span className="job-card-date">
                      {group.localOnly && <span className="local-tag">Only in this browser · </span>}
                      {historyDate(group.latestAt)}
                    </span>
                  </div>
                  <div className="job-card-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      aria-expanded={isExpanded && !showsPosting}
                      onClick={() => toggleCard(card, false)}
                    >
                      {isExpanded && !showsPosting ? 'Collapse' : 'View'}
                    </button>
                    {group.posting && (
                      <button
                        className="btn btn-secondary btn-sm"
                        aria-expanded={isExpanded && showsPosting}
                        onClick={() => toggleCard(card, true)}
                      >
                        {isExpanded && showsPosting ? 'Hide posting' : 'Posting'}
                      </button>
                    )}
                    {/* The account's cards replace these with new keys, so a delete begun now would lose its Undo (#682). */}
                    <button
                      className="btn btn-ghost btn-sm job-card-delete"
                      style={{ visibility: asking === group.key ? 'hidden' : undefined }}
                      onClick={(e) => clickDelete(group, e.detail)}
                      disabled={syncing || uploading || warnsOnDelete === null}
                    >
                      Delete
                    </button>
                  </div>
                  {asking === group.key && <DeleteQuestion onCancel={() => cancelDelete(group)} onDelete={(dontShowAgain) => confirmDelete(group, dontShowAgain)} />}
                </div>

                {opened.has(card) && (
                  <div className={`job-card-reveal${isExpanded ? ' open' : ''}`} {...(!isExpanded && { inert: '' })}>
                  <div>
                  {showsPosting ? <PostingView posting={group.posting!} url={group.url} /> : (
                  <div className="job-card-body">
                    {group.coverLetters.map((cl, i) => (
                      <div key={cl.id} className="artifact">
                        <div className="artifact-header">
                          <span className="artifact-label">
                            Cover Letter{group.coverLetters.length > 1 ? ` ${i + 1}` : ''}
                          </span>
                          <span className="artifact-date">{historyDate(cl.createdAt)}</span>
                        </div>
                        <SourceLine source={cl.source} stored={designHashes} />
                        <div className="letter-box letter-preview">
                          <pre className="letter-text">{cl.letter}</pre>
                        </div>
                        <div className="artifact-actions">
                          <button className="btn btn-secondary btn-sm" onClick={thenAsk(cl.id, 'letter', 'copy', () => copyLetter(cl))}>
                            {copiedId === cl.id ? '✓ Copied' : 'Copy'}
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={thenAsk(cl.id, 'letter', 'pdf', () => downloadCoverLetterPdf(cl.letter, { title: group.title, company: group.company }, cl.createdAt))}
                          >
                            PDF
                          </button>
                        </div>
                        {reviewFor === cl.id && <ReviewAsk onClose={() => setReviewFor(null)} />}
                      </div>
                    ))}

                    {group.tailoredResumes.map((tr, i) => (
                      <div key={tr.id} className="artifact">
                        <div className="artifact-header">
                          <span className="artifact-label">
                            Tailored Resume{group.tailoredResumes.length > 1 ? ` ${i + 1}` : ''}
                          </span>
                          <span className="artifact-date">{historyDate(tr.createdAt)}</span>
                        </div>
                        <SourceLine source={tr.resume.source} stored={designHashes} />
                        {typeof tr.resume.atsScore === 'number' && (
                          <p className="artifact-meta">
                            Job match {tr.resume.atsScore}{tr.resume.editedAt ? ' · Scored before your edits' : ''}
                          </p>
                        )}
                        <WhatChanged changes={tr.resume.changes} edited={!!tr.resume.editedAt} flat />
                        <div className="artifact-actions">
                          <DownloadMenu
                            className="btn btn-secondary btn-sm"
                            options={tr.resume.sourceHash && designHashes.includes(tr.resume.sourceHash)
                              ? [{ label: 'Word', note: 'Your design', onSelect: thenAsk(tr.id, 'resume', 'word', () => downloadResumeWord(tr.resume, group.title)) }, { label: 'PDF', note: 'Cover Me layout', onSelect: thenAsk(tr.id, 'resume', 'pdf', () => downloadTailoredResumePdf(tr.resume, group.title)) }]
                              : [{ label: 'PDF', onSelect: thenAsk(tr.id, 'resume', 'pdf', () => downloadTailoredResumePdf(tr.resume, group.title)) }, { label: 'Word', onSelect: thenAsk(tr.id, 'resume', 'word', () => downloadResumeWord(tr.resume, group.title)) }]}
                          />
                          {/* Not for "Your design": its Word file takes only some edits, and the user can edit it in Word. (#118) */}
                          {!(tr.resume.sourceHash && designHashes.includes(tr.resume.sourceHash)) && (
                            <button className="btn btn-secondary btn-sm" onClick={() => void openResumeEditor(tr.id)}>
                              <EditIcon />
                              Edit
                            </button>
                          )}
                        </div>
                        {reviewFor === tr.id && <ReviewAsk onClose={() => setReviewFor(null)} />}
                      </div>
                    ))}
                  </div>
                  )}
                  </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PostingView({ posting, url }: { posting: SavedPosting; url: string }) {
  return (
    <div className="job-card-body">
      <div className="artifact">
        <div className="artifact-header">
          <span className="artifact-label">Job posting</span>
          <span className="artifact-date">Saved {new Date(posting.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </div>
        <p className="artifact-meta">
          The {url ? <a className="text-link" href={url} target="_blank" rel="noreferrer">live posting</a> : 'live posting'} may have changed or been taken down.
        </p>
        <div className="letter-box">
          <pre className="letter-text">{posting.text}</pre>
        </div>
      </div>
    </div>
  )
}

function SourceLine({ source, stored }: { source?: ResumeSource; stored: string[] }) {
  if (!source) return null
  const fileId = source.fileId && stored.includes(source.fileId) ? source.fileId : undefined
  return (
    <p className="artifact-meta artifact-source">
      {fromLine(source)}
      {fileId && (
        <>
          {' · '}
          <button type="button" className="upload-link" aria-label={`Download ${source.filename}`} onClick={() => void downloadStoredFile(fileId, source.filename)}>Download</button>
        </>
      )}
    </p>
  )
}
