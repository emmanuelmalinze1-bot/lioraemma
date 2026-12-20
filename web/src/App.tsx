import type { ReactNode } from 'react'
import { useEffect } from 'react'

import { FatalErrorBoundary, RedwoodProvider } from '@redwoodjs/web'
import { RedwoodApolloProvider } from '@redwoodjs/web/apollo'

import GlobalNotifier from 'src/components/GlobalNotifier/GlobalNotifier'
import Wallpaper from 'src/components/Wallpaper/Wallpaper'
import { initAuthListener } from 'src/lib/appState'
import FatalErrorPage from 'src/pages/FatalErrorPage'

import './index.css'

interface AppProps {
  children?: ReactNode
}

const App = ({ children }: AppProps) => {
  useEffect(() => {
    initAuthListener()
  }, [])

  return (
    <FatalErrorBoundary page={FatalErrorPage}>
      <RedwoodProvider titleTemplate="%PageTitle | %AppTitle">
        <RedwoodApolloProvider>
          <Wallpaper />
          {children}
          <GlobalNotifier />
        </RedwoodApolloProvider>
      </RedwoodProvider>
    </FatalErrorBoundary>
  )
}

export default App
