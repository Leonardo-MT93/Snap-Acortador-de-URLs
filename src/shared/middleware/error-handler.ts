import type { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err)
  const isDev = process.env.NODE_ENV !== 'production'
  const message = err instanceof Error ? err.message : String(err)
  res.status(500).json({
    error: 'Internal Server Error',
    ...(isDev && { message }),
  })
}
