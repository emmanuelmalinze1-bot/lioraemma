import { useEffect, useState } from 'react'

import { loadSettings, subscribeSettings } from 'src/lib/appState'

const Wallpaper = () => {
  const [url, setUrl] = useState(() => loadSettings().wallpaperUrl)

  useEffect(() => subscribeSettings((s) => setUrl(s.wallpaperUrl || '')), [])

  useEffect(() => {
    const body = document.body
    if (url) {
      body.style.backgroundImage = `linear-gradient(rgba(5,6,8,0.72), rgba(5,6,8,0.72)), url("${url}")`
      body.style.backgroundSize = 'cover'
      body.style.backgroundPosition = 'center'
      body.style.backgroundAttachment = 'fixed'
    } else {
      body.style.backgroundImage = ''
      body.style.backgroundSize = ''
      body.style.backgroundPosition = ''
      body.style.backgroundAttachment = ''
    }
  }, [url])

  return null
}

export default Wallpaper
