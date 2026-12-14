import { expect, test } from 'vitest'
import { permissionProblems } from './manifest-checks.mjs'

const ATS = ['greenhouse.io', 'lever.co', 'myworkdayjobs.com', 'ashbyhq.com', 'bamboohr.com', 'workable.com'].map((h) => `https://*.${h}/*`)
const manifest = (extra = {}) => ({ host_permissions: [...ATS], side_panel: { default_path: 'p.html' }, minimum_chrome_version: '116', ...extra })

test('the job boards alone pass', () => {
  expect(permissionProblems(manifest())).toEqual([])
})

test('every site is refused, at install or asked for later (#522)', () => {
  expect(permissionProblems(manifest({ host_permissions: [...ATS, 'https://*/*'] }))).toEqual(['broad host permission: https://*/*'])
  expect(permissionProblems(manifest({ host_permissions: [...ATS, '<all_urls>'] }))).toEqual(['broad host permission: <all_urls>'])
  expect(permissionProblems(manifest({ optional_host_permissions: ['https://*/*', 'http://*/*'] })))
    .toEqual(['broad optional host permission: https://*/*', 'broad optional host permission: http://*/*'])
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
