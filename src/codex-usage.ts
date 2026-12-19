// A short-lived stdio client. The flow runner is synchronous, but the app-server
// needs stdin kept open until its reply. Only return the rate limit windows.
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'

const windows = process.platform === 'win32'
let stopped = false
const server = spawn('codex', ['app-server'], { detached: !windows, stdio: ['pipe', 'pipe', 'ignore'] })
const timer = setTimeout(stop, 5000)
function stop() {
  if (stopped) return
  stopped = true
  clearTimeout(timer)
  server.stdin.destroy()
  server.stdout.destroy()
  // The npm launcher wraps the native app-server. Dispose the entire
  // private group, including children that ignore EOF.
  if (!server.pid) return
  if (windows) {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore', timeout: 1000 })
    server.kill()
  } else {
    try { process.kill(-server.pid, 'SIGKILL') } catch { /* already exited */ }
  }
}
server.on('error', stop)
server.on('exit', stop)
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
