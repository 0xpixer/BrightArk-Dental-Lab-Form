import { LoaderCircle } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { useT } from '@/lib/i18n/client'

interface SubmitSectionProps {
  isSubmitting: boolean
  isUploading?: boolean
  onSaveDraft: () => void
  draftSaved?: boolean
  submitLabel?: string
}

export function SubmitSection({ isSubmitting, isUploading = false, onSaveDraft, draftSaved, submitLabel = 'Submit Order' }: SubmitSectionProps) {
  const t = useT()
  return (
    <div className="space-y-3 md:static">
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface p-4 md:relative md:border-0 md:bg-transparent md:p-0">
        <button
          type="submit"
          disabled={isSubmitting || isUploading}
          className="flex w-full items-center justify-center gap-2 rounded-card bg-primary py-3.5 text-sm font-semibold text-white transition-colors duration-brand hover:bg-[#e06d15] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {(isSubmitting || isUploading) && <MorphIcon icon={LoaderCircle} className="h-4 w-4 animate-spin" />}
          {isSubmitting ? t('Saving…') : isUploading ? t('Uploading files…') : t(submitLabel)}
        </button>
      </div>

      <button
        type="button"
        onClick={onSaveDraft}
        className="hidden w-full rounded-card border border-border py-2.5 text-sm font-semibold text-text transition-colors duration-brand hover:bg-bg md:block"
      >
        {draftSaved ? t('Draft Saved ✓') : t('Save Draft')}
      </button>

      <button
        type="button"
        onClick={onSaveDraft}
        className="w-full rounded-card border border-border py-2.5 text-sm font-semibold text-text transition-colors duration-brand hover:bg-bg md:hidden"
      >
        {draftSaved ? t('Draft Saved ✓') : t('Save Draft')}
      </button>
    </div>
  )
}
