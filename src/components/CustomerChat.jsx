import { useEffect, useRef, useState } from 'react'
import axios from 'axios'

function createSessionId() {
  const storageKey = 'craftmate-chat-session'
  let sessionId = window.sessionStorage.getItem(storageKey)
  if (!sessionId) {
    sessionId = window.crypto?.randomUUID?.() || `craftmate-${Date.now()}-${Math.random().toString(36).slice(2)}`
    window.sessionStorage.setItem(storageKey, sessionId)
  }
  return sessionId
}

export default function CustomerChat() {
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Hi! I’m the CraftMate helper. Ask me about craft ideas, materials, or how to use the planner.' },
  ])
  const listRef = useRef(null)
  const sessionId = useRef('')

  useEffect(() => {
    sessionId.current = createSessionId()
  }, [])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, isSending, isOpen])

  async function sendMessage(event) {
    event?.preventDefault()
    const chatInput = message.trim()
    if (!chatInput || isSending) return

    setMessages(current => [...current, { role: 'user', text: chatInput }])
    setMessage('')
    setIsSending(true)
    try {
      const response = await axios.post('/api/chat', {
        message: chatInput,
        sessionId: sessionId.current || createSessionId(),
      })
      setMessages(current => [...current, { role: 'assistant', text: response.data.reply }])
    } catch (error) {
      const errorText = error.response?.data?.message || 'I couldn’t reach the chat service. Please try again in a moment.'
      setMessages(current => [...current, { role: 'error', text: errorText }])
    } finally {
      setIsSending(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  return <>
    {isOpen && <section className="customer-chat-panel" aria-label="CraftMate chat">
      <header className="customer-chat-header">
        <div><strong>CraftMate helper</strong><span>Ask a craft question</span></div>
        <button type="button" className="customer-chat-close" onClick={() => setIsOpen(false)} aria-label="Close chat">×</button>
      </header>
      <div className="customer-chat-messages" ref={listRef} aria-live="polite">
        {messages.map((item, index) => <div className={`customer-chat-message customer-chat-${item.role}`} key={`${item.role}-${index}`}>
          {item.text}
        </div>)}
        {isSending && <div className="customer-chat-message customer-chat-assistant" role="status">Thinking…</div>}
      </div>
      <form className="customer-chat-form" onSubmit={sendMessage}>
        <textarea
          aria-label="Your message"
          placeholder="Ask about a craft…"
          value={message}
          maxLength={500}
          rows={2}
          onChange={event => setMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSending}
        />
        <button type="submit" className="btn btn-dark" disabled={!message.trim() || isSending}>Send</button>
      </form>
      <p className="customer-chat-hint">Enter to send · Shift+Enter for a new line</p>
    </section>}
    <button
      type="button"
      className="customer-chat-launcher"
      onClick={() => setIsOpen(value => !value)}
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Close CraftMate chat' : 'Open CraftMate chat'}
    >
      <span aria-hidden="true">{isOpen ? '×' : '✦'}</span>{isOpen ? 'Close chat' : 'Ask CraftMate'}
    </button>
  </>
}
