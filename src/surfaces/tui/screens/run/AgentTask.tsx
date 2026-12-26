// Agent prompt/status: read-only view of the saved initial prompt and status.

import { useEffect, useState } from 'react'
import { Box, Text, useInput } from 'ink'
import { Frame } from '../../components/Frame.js'
import { Row } from '../../components/Row.js'
import { Section, SectionEnd } from '../../components/Section.js'
import { useRouter } from '../../router.js'
import { taskStatusLabel } from '../../utils/agentLabel.js'
import { translatePhrase } from '../../../../i18n/catalog.js'
import { useLanguage } from '../../contexts/LanguageContext.js'
import { colors } from '../../utils/tokens.js'
import { findAgent, readRun } from '../../../../core/runs.js'
import type { AgentRecord } from '../../../../core/types.js'

const REFRESH_INTERVAL_MS = 5000

export function AgentTask() {
  const { selectedAgentId, pop } = useRouter()
  const { language, t } = useLanguage()
  const [agent, setAgent] = useState<AgentRecord | null>(() =>
    selectedAgentId ? (() => { try { return findAgent(selectedAgentId) } catch { return null } })() : null
  )
  const [run, setRun] = useState<{ name: string } | null>(() =>
    agent ? (() => { try { return readRun(agent.run_id) } catch { return null } })() : null
  )

  useEffect(() => {
    if (!selectedAgentId) {
      setAgent(null)
      setRun(null)
      return
    }
    const refresh = (): void => {
      try {
        const nextAgent = findAgent(selectedAgentId)
        const nextRun = readRun(nextAgent.run_id)
        setAgent(nextAgent)
        setRun(nextRun)
      } catch {
        setAgent(null)
        setRun(null)
      }
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [selectedAgentId])

  useInput((_input, key) => {
    if (key.return || key.escape || key.backspace) {
      pop()
    }
  })

  if (!agent || !run) {
    return (
      <Frame breadcrumb={['ReevesAgents', 'Runs']} statusContext="Agent not found">
        <Box flexDirection="column">
          <Text color={colors.text.dim}>{translatePhrase(language, 'Agent not found.')}</Text>
          <Box marginTop={1}>
            <Row selected={true} primary="Back" hint="return to agent detail" />
          </Box>
        </Box>
      </Frame>
    )
  }

  const status = taskStatusLabel(t, agent.task_status)
  return (
    <Frame
      breadcrumb={['ReevesAgents', 'Runs', run.name, 'Agents', agent.nickname, 'Prompt']}
      meta={[{ label: 'status', value: status }]}
      tagline="Read-only view of this agent's initial prompt and current status."
      statusKeys="enter/esc back"
    >
      <Box flexDirection="column">
        <Section label="Prompt" />
        <Row selected={false} primary="Prompt" trailing={agent.task || '(no prompt)'} />
        <Row selected={false} primary="Status" trailing={status} verbatim="trailing" />
        <Row
          selected={false}
          primary="Note"
          trailing={agent.task_note || '(no note)'}
          verbatim={agent.task_note ? 'trailing' : undefined}
        />
        <Row
          selected={false}
          primary="Last seen"
          trailing={agent.last_seen
            ? t('runtime.secondsAgo', { seconds: Math.round((Date.now() - agent.last_seen) / 1000) })
            : 'never'}
        />
        <SectionEnd />

        <Section label="Actions" />
        <Row selected={true} primary="Back" hint="return to agent detail" />
        <SectionEnd />
      </Box>
    </Frame>
  )
}
