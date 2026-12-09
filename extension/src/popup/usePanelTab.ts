import { useEffect, useState } from 'react'

export interface PanelTab {
  id: number
  slide: '' | 'left' | 'right'
  pageLoads: number
}

// The tab the panel works on: its window's active tab. Opened as a tab of its
// own, it follows the focused window instead, the way the e2e suite drives it (#522).
export function usePanelTab(): PanelTab | null {
  const [tab, setTab] = useState<PanelTab | null>(null)

  useEffect(() => {
    let windowId: number | undefined
    let selfId: number | undefined
    let index = -1
    let alive = true

    const show = (t: chrome.tabs.Tab | undefined) => {
      if (!alive || t?.id === undefined || (t.id === selfId && index >= 0)) return
      const slide = index < 0 || t.index === index ? '' : t.index > index ? 'right' : 'left'
      index = t.index
      setTab((cur) => (cur?.id === t.id ? cur : { id: t.id!, slide, pageLoads: 0 }))
    }
    const look = async () => {
      const [t] = await chrome.tabs.query(windowId === undefined ? { active: true, lastFocusedWindow: true } : { active: true, windowId })
      show(t)
    }

    const activated = (info: chrome.tabs.TabActiveInfo) => { if (windowId === undefined || info.windowId === windowId) void look() }
    const focused = () => { if (windowId === undefined) void look() }
    const updated = (id: number, change: chrome.tabs.TabChangeInfo) => {
      if (change.status !== 'complete' && !change.url) return
      setTab((cur) => (cur?.id === id ? { ...cur, slide: '', pageLoads: cur.pageLoads + 1 } : cur))
    }

    void (async () => {
      const self = await chrome.tabs.getCurrent()
      selfId = self?.id
      windowId = self ? undefined : (await chrome.windows.getCurrent()).id
      await look()
    })()
    chrome.tabs.onActivated.addListener(activated)
    chrome.windows.onFocusChanged.addListener(focused)
    chrome.tabs.onUpdated.addListener(updated)
    return () => {
      alive = false
      chrome.tabs.onActivated.removeListener(activated)
      chrome.windows.onFocusChanged.removeListener(focused)
      chrome.tabs.onUpdated.removeListener(updated)
    }
  }, [])

  return tab
}
