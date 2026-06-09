export interface Config {
  port: number
  nodeEnv: 'development' | 'production'
  dbName: string
}

export function loadConfig(): Config {
  const nodeEnv: Config['nodeEnv'] =
    process.env.NODE_ENV === 'production' ? 'production' : 'development'

  if (nodeEnv === 'production' && !process.env.PORT) {
    throw new Error(
      'PORT environment variable is required in production. Set it before starting the server.',
    )
  }

  if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
    throw new Error(
      'JWT_SECRET environment variable is required in production. Set it before starting the server.',
    )
  }

  return {
    port: process.env.PORT ? Number(process.env.PORT) : 3000,
    nodeEnv,
    dbName: process.env.DB_NAME ?? 'snap.db',
  }
}
