import { randomBytes } from 'node:crypto'
import {
  insertUrl,
  findBySlug as repoFind,
  listUrls as repoList,
  listUrlsByUser as repoListByUser,
  deleteUrl as repoDelete,
} from './urls.repository.js'
import type { Url } from '../../shared/types/index.js'

function generateSlug(): string {
  return randomBytes(4).toString('base64url').slice(0, 6)
}

export function createUrl(target: string, userId: number): Url {
  let slug = generateSlug()
  while (repoFind(slug)) slug = generateSlug()
  return insertUrl(slug, target, userId)
}

export function findBySlug(slug: string): Url | undefined {
  return repoFind(slug)
}

export function listUrls(): Url[] {
  return repoList()
}

export function listUserUrls(userId: number): Url[] {
  return repoListByUser(userId)
}

export function deleteUrl(slug: string, userId: number): void {
  const url = repoFind(slug)
  if (!url) {
    throw Object.assign(new Error('URL not found'), { status: 404 })
  }
  if (url.userId !== userId) {
    throw Object.assign(new Error('You do not own this URL'), { status: 403 })
  }
  repoDelete(url.id)
}
