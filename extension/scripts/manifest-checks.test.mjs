import { expect, test } from 'vitest'
import { permissionProblems } from './manifest-checks.mjs'

const ATS = ['greenhouse.io', 'lever.co', 'myworkdayjobs.com', 'ashbyhq.com', 'bamboohr.com', 'workable.com'].map((h) => `https://*.${h}/*`)
const manifest = (extra = {}) => ({ host_permissions: [...ATS], optional_host_permissions: ['https://*/*', 'http://*/*'], side_panel: { default_path: 'p.html' }, minimum_chrome_version: '116', ...extra })

test('every site may be asked for later, which adds no install warning (#522)', () => {
  expect(permissionProblems(manifest())).toEqual([])
})

test('every site at install is refused, since it brings back the install warning', () => {
  expect(permissionProblems(manifest({ host_permissions: [...ATS, 'https://*/*'] }))).toEqual(['broad host permission: https://*/*'])
  expect(permissionProblems(manifest({ host_permissions: [...ATS, '<all_urls>'] }))).toEqual(['broad host permission: <all_urls>'])
})

test('the side panel needs Chrome 116, where the icon can open it', () => {
  expect(permissionProblems(manifest({ minimum_chrome_version: undefined }))).toEqual(['side_panel needs minimum_chrome_version 116 or later'])
  expect(permissionProblems(manifest({ minimum_chrome_version: '114' }))).toEqual(['side_panel needs minimum_chrome_version 116 or later'])
})

test('files exposed to every site are refused', () => {
  expect(permissionProblems(manifest({ web_accessible_resources: [{ resources: ['a.js'], matches: ['<all_urls>'] }] })))
    .toEqual(['web_accessible_resources exposed to all sites: a.js'])
})

test('an embedded job board left out of host access is reported', () => {
  expect(permissionProblems(manifest({ host_permissions: ATS.slice(1) }))).toEqual(['missing host permission https://*.greenhouse.io/*'])
})
