'use client'

import { useState } from 'react'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

export function DeleteDialog({ open, onOpenChange, title, description, disabled, onDelete, onClosed }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  disabled?: boolean
  onDelete: () => Promise<void>
  onClosed: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)

  async function remove() {
    setDeleting(true)
    setFailed(false)
    try {
      await onDelete()
    } catch {
      setFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!deleting) { onOpenChange(next); setFailed(false) } }}>
      {/* Radix returns focus to a dialog's own trigger, and this one has none (#546). */}
      <AlertDialogContent onCloseAutoFocus={(e) => { e.preventDefault(); onClosed() }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && <p role="alert" className="text-[13px] text-destructive">Couldn&apos;t delete it. Try again.</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          {/* Not AlertDialogAction: it closes the dialog before the delete finishes (#27). */}
          <Button variant="destructive" onClick={remove} disabled={deleting || disabled}>
            {deleting ? <><Spinner className="size-3.5" />Deleting</> : 'Delete'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
