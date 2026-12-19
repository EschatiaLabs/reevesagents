// A short-lived stdio client. The flow runner is synchronous, but the app-server
// needs stdin kept open until its reply. Only return the rate limit windows.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

const server = spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] })
const timer = setTimeout(stop, 5000)
function stop() {
  clearTimeout(timer)
  server.stdin.end()
  server.kill('SIGKILL')
}
server.on('error', stop)
server.on('exit', () => clearTimeout(timer))
server.stdin.on('error', stop)
function send(message: object) {
  server.stdin.write(JSON.stringify(message) + '\n')
}
const lines = createInterface({ input: server.stdout })
lines.on('line', line => {
  try {
    const reply = JSON.parse(line)
    if (reply.id === 1 && reply.result) {
      send({ method: 'initialized' })
      send({ id: 2, method: 'account/rateLimits/read', params: {} })
    } else if (reply.id === 2 && reply.result) {
      const { rateLimits, rateLimitsByLimitId } = reply.result
      const limits = rateLimitsByLimitId?.codex ?? rateLimits
      if (limits && (!limits.limitId || limits.limitId === 'codex')) {
        process.stdout.write(JSON.stringify({ readAt: Date.now(), primary: limits.primary, secondary: limits.secondary }))
      }
      stop()
    } else if (reply.error) stop()
  } catch { stop() }
})
send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'reevesagents', version: '1' } } })
