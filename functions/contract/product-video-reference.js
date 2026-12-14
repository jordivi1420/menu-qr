const uploadKey = /^[a-f\d]{32}$/
const draftPath = /^restaurants\/[\w-]{1,128}\/(?:products|promotions)\/([a-f\d]{32})\.mp4$/
const publishedPath = /^menuPublic\/[a-z\d-]{1,80}\/[a-zA-Z\d_-][a-zA-Z\d_.-]{0,143}\.mp4$/

export function isProductVideoUploadId(value) {
  return typeof value === 'string' && uploadKey.test(value)
}

export function productVideoPath(value) {
  if (typeof value !== 'string' || !value.startsWith('cv-storage:')) return null
  const path = value.slice('cv-storage:'.length)
  const draft = draftPath.exec(path)
  return isProductVideoUploadId(draft?.[1]) || publishedPath.test(path) ? path : null
}
