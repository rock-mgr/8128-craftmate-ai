import { useFlashMessage } from '../state/FlashMessageStore.jsx'

export default function FlashMessage() {
  const { flashMessage, clearMessage } = useFlashMessage()
  if (!flashMessage.message) return null
  return <div className={'flash-message alert alert-' + flashMessage.type} role="status">
    <span>{flashMessage.message}</span>
    <button type="button" className="flash-close" onClick={clearMessage} aria-label="Dismiss">×</button>
  </div>
}
