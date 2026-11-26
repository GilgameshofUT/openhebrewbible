import type { MetadataRoute } from 'next'
import { listPassages, passagePath, SITE_URL } from '@/lib/passage'

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    ...listPassages().map((passage) => ({
      url: `${SITE_URL}${passagePath(passage.book, passage.chapter)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ]
}
