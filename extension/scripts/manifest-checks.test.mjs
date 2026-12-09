import { expect, test } from 'vitest'
import { permissionProblems } from './manifest-checks.mjs'

const ATS = ['greenhouse.io', 'lever.co', 'myworkdayjobs.com', 'ashbyhq.com', 'bamboohr.com', 'workable.com'].map((h) => `https://*.${h}/*`)
const manifest = (extra = {}) => ({ host_permissions: [...ATS], optional_host_permissions: ['https://*/*', 'http://*/*'], ...extra })

test('every site may be asked for later, which adds no install warning (#522)', () => {
  expect(permissionProblems(manifest())).toEqual([])
})

test('every site at install is refused, since it brings back the install warning', () => {
  expect(permissionProblems(manifest({ host_permissions: [...ATS, 'https://*/*'] }))).toEqual(['broad host permission: https://*/*'])
  expect(permissionProblems(manifest({ host_permissions: [...ATS, '<all_urls>'] }))).toEqual(['broad host permission: <all_urls>'])
})

test('files exposed to every site are refused', () => {
  expect(permissionProblems(manifest({ web_accessible_resources: [{ resources: ['a.js'], matches: ['<all_urls>'] }] })))
    .toEqual(['web_accessible_resources exposed to all sites: a.js'])
})

test('an embedded job board left out of host access is reported', () => {
  expect(permissionProblems(manifest({ host_permissions: ATS.slice(1) }))).toEqual(['missing host permission https://*.greenhouse.io/*'])
})
