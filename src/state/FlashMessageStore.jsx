import { atom, useAtom } from 'jotai'

export const flashMessageAtom = atom({ message: '', type: 'success' })
let timeoutId = null

export const useFlashMessage = () => {
  const [flashMessage, setFlashMessage] = useAtom(flashMessageAtom)

  const clearMessage = () => {
    if (timeoutId) clearTimeout(timeoutId)
    timeoutId = null
    setFlashMessage({ message: '', type: 'success' })
  }

  const showMessage = (message, type = 'success') => {
    if (timeoutId) clearTimeout(timeoutId)
    setFlashMessage({ message, type })
    timeoutId = setTimeout(clearMessage, 3000)
  }

  return { flashMessage, showMessage, clearMessage }
}
