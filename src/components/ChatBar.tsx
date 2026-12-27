import { ArrowUp } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useRootStore } from '../stores/RootStoreProvider'

export const ChatBar = observer(function ChatBar() {
  const { chatStore } = useRootStore()
  const { messages, isWaiting } = chatStore
  const [text, setText] = useState('')
  const logRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [messages.length, isWaiting])

  return (
    <section aria-label="Chat" className="border-t p-3 text-sm">
      <ol ref={logRef} aria-live="polite" className="max-h-40 overflow-y-auto">
        {messages.map(({ id, role, text, changes, failed }) => (
          <li key={id} className="mb-3 px-1">
            <span className="font-medium">{role === 'user' ? 'You' : 'Assistant'}</span>
            <p className={failed ? 'text-destructive' : undefined}>{text}</p>
            {!!changes?.length && <p className="text-muted-foreground">{changes.join(' · ')}</p>}
          </li>
        ))}
        {isWaiting && <li className="mb-3 px-1 text-muted-foreground">Working on it…</li>}
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (isWaiting || !text.trim()) return
          void chatStore.send(text)
          setText('')
        }}
      >
        <Input
          type="text"
          aria-label="Message"
          placeholder="Ask for a change, for example “Make the opening sharper”"
          maxLength={2000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" size="icon" aria-label="Send" disabled={isWaiting || !text.trim()}>
          <ArrowUp size={16} />
        </Button>
      </form>
    </section>
  )
})
