import { createApp } from './app.js'
import { loadConfig } from './config.js'
import { migrate } from './shared/db/database.js'

const config = loadConfig()
migrate()
const app = createApp()

app.listen(config.port, () => {
  console.log(`Snap running on http://localhost:${config.port} [${config.nodeEnv}]`)
})
