export const FIRST_NOTIFICATION_AUDIO =
  '/Leora AI trading bot is ready to take profitable trades.mp3'

let audioEl: HTMLAudioElement | null = null
let adopted = false

export const getNotifierAudio = (): HTMLAudioElement | null => {
  if (typeof window === 'undefined') return null
  if (!audioEl) {
    audioEl = new Audio()
    audioEl.preload = 'auto'
  }
  return audioEl
}

export const markNotifierAudioAdopted = () => {
  adopted = true
}

export const primeNotifierAudio = (src: string = FIRST_NOTIFICATION_AUDIO) => {
  if (typeof window === 'undefined') return
  const audio = getNotifierAudio()
  if (!audio) return

  adopted = false
  audio.pause()
  audio.muted = true
  audio.volume = 0

  const absoluteSrc = new URL(src, window.location.href).href
  if (audio.src !== absoluteSrc) {
    audio.src = src
  }

  const attempt = audio.play()
  if (!attempt) return

  void attempt
    .then(() => {
      window.setTimeout(() => {
        if (adopted) return
        audio.pause()
        audio.currentTime = 0
        audio.muted = false
        audio.volume = 0.55
      }, 2500)
    })
    .catch(() => undefined)
}
