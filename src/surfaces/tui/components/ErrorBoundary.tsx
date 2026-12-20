// Error boundary: catches render errors and shows recovery UI.
// Inputs: children ReactNode, optional language for the fallback labels.
// Outputs: normal render or error fallback.
// Invariant: writes error to stderr on catch; exits on unrecoverable.

import { Component } from 'react'
import type { ReactNode } from 'react'
import { Box, Text } from 'ink'
import { colors } from '../utils/tokens.js'
import { translate } from '../../../i18n/catalog.js'
import { DEFAULT_LANGUAGE, type LanguageCode } from '../../../i18n/languages.js'
import { useLanguage } from '../contexts/LanguageContext.js'

interface Props {
  children: ReactNode
  language?: LanguageCode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error): void {
    process.stderr.write(`[ERROR] ${error.message}\n`)
  }

  render(): ReactNode {
    if (this.state.hasError && this.state.error) {
      const language = this.props.language ?? DEFAULT_LANGUAGE
      return (
        <Box flexDirection="column" paddingX={1}>
          <Box marginBottom={1}>
            <Text color={colors.status.error} bold>{translate(language, 'errorBoundary.title')}</Text>
          </Box>
          <Text color={colors.text.primary}>{this.state.error.message}</Text>
          <Box marginTop={1}>
            <Text color={colors.text.muted} dimColor>{translate(language, 'errorBoundary.quitHint')}</Text>
          </Box>
        </Box>
      )
    }
    return this.props.children
  }
}

// The TUI boundary: reads the active language so the fallback follows the user's choice.
// The class itself takes the language as a prop so it stays renderable without a provider.
export function LocalizedErrorBoundary({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  return <ErrorBoundary language={language}>{children}</ErrorBoundary>
}
