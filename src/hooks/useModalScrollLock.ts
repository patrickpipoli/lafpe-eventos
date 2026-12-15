import { useEffect } from 'react'

let activeModalLocks = 0
let savedBodyOverflow = ''
let savedContainerOverflow = ''
let savedContainerTouchAction = ''

function lockAppScroll(): void {
  activeModalLocks += 1
  if (activeModalLocks > 1) return

  savedBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'

  const container = document.querySelector<HTMLElement>('[data-app-scroll-container="true"]')
  if (container) {
    savedContainerOverflow = container.style.overflowY
    savedContainerTouchAction = container.style.touchAction
    container.style.overflowY = 'hidden'
    container.style.touchAction = 'none'
  }
}

function unlockAppScroll(): void {
  activeModalLocks = Math.max(0, activeModalLocks - 1)
  if (activeModalLocks > 0) return

  document.body.style.overflow = savedBodyOverflow
  const container = document.querySelector<HTMLElement>('[data-app-scroll-container="true"]')
  if (container) {
    container.style.overflowY = savedContainerOverflow
    container.style.touchAction = savedContainerTouchAction
  }
}

/**
 * Locks the app's real inner scroll container (`[data-app-scroll-container="true"]`)
 * and `document.body` while a modal/drawer is open, preventing iOS/Android
 * background scroll-chaining. Reference-counted so nested modals stay locked.
 */
export function useModalScrollLock(active: boolean, onEscape?: () => void): void {
  useEffect(() => {
    if (!active) return
    lockAppScroll()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onEscape) {
        onEscape()
      }
    }
    if (onEscape) {
      window.addEventListener('keydown', onKeyDown)
    }
    return () => {
      unlockAppScroll()
      if (onEscape) {
        window.removeEventListener('keydown', onKeyDown)
      }
    }
  }, [active, onEscape])
}
