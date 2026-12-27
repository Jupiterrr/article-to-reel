import { EllipsisVertical, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** The menu behind the three dots. It asks before anything is deleted. */
export function DeleteMenu(props: {
  title: string
  question: string
  /** What else is deleted with it. */
  consequence: string
  /** Why it cannot be deleted right now. */
  blocked?: string | null
  /** The menu opens. A good moment to look again if it is still blocked. */
  onOpen?: () => void
  /** Returns false if that failed. */
  onDelete: () => Promise<boolean>
}) {
  const { title, question, consequence, blocked, onOpen, onDelete } = props
  const [isAsking, setIsAsking] = useState(false)
  const [state, setState] = useState<'idle' | 'deleting' | 'failed'>('idle')

  async function confirm() {
    setState('deleting')
    if (await onDelete()) setIsAsking(false)
    else setState('failed')
  }

  return (
    <>
      <DropdownMenu onOpenChange={(isOpen) => isOpen && onOpen?.()}>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label={`More for ${title}`} />
          }
        >
          <EllipsisVertical size={16} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            variant="destructive"
            disabled={!!blocked}
            onClick={() => {
              setState('idle')
              setIsAsking(true)
            }}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
          {blocked && (
            <p className="max-w-52 px-1.5 py-1 text-xs text-muted-foreground">{blocked}</p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog
        open={isAsking}
        onOpenChange={(isOpen) => state !== 'deleting' && setIsAsking(isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{question}</AlertDialogTitle>
            <AlertDialogDescription>
              “<span lang="de">{title}</span>” {consequence} This cannot be undone.
            </AlertDialogDescription>
            {state === 'failed' && (
              <p role="alert" className="text-sm text-destructive">
                It could not be deleted. Try again.
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={state === 'deleting'}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={state === 'deleting'}
              onClick={() => void confirm()}
            >
              {state === 'deleting' ? 'Deleting…' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
