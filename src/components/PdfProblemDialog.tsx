import { observer } from 'mobx-react-lite'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { pdfProblems } from '../pdf-import/pdfProblems'
import { useRootStore } from '../stores/RootStoreProvider'

/** Says that a PDF could not be imported and what to do now. */
export const PdfProblemDialog = observer(function PdfProblemDialog(props: {
  fileName: string
  onRetry: () => void
}) {
  const { articleStore } = useRootStore()
  if (!articleStore.problem) return null
  const { title, text, steps } = pdfProblems[articleStore.problem]

  return (
    <Dialog open onOpenChange={(open) => !open && articleStore.dismissProblem()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug">{title}</DialogTitle>
          <p className="truncate text-xs text-muted-foreground" title={props.fileName}>
            {props.fileName}
          </p>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        {steps.length > 0 && (
          <ol className="list-decimal space-y-1.5 pl-5 marker:text-muted-foreground">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        <DialogFooter showCloseButton>
          <Button onClick={props.onRetry}>Choose another PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
