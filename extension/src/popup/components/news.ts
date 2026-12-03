// A dismissed card's buttons unmount, so hand keyboard focus to the page's first control, not <body> (#242).
export function focusPastNews() {
  const controls = document.querySelectorAll<HTMLElement>('.page button, .page a[href], .page input')
  Array.from(controls).find((el) => !el.closest('.news-card'))?.focus()
}
