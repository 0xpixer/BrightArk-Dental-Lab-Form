'use client'

import { useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { Node, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { Bold, Clapperboard, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Table, Underline, Undo2, Unlink, type IconNode } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { uploadAcademyMedia } from './uploadAcademyMedia'

/** <video src controls> as a block node, so imported walkthrough videos survive an edit. */
const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null } }
  },
  parseHTML() {
    return [{ tag: 'video', getAttrs: (element) => ({ src: (element as HTMLElement).getAttribute('src') ?? (element as HTMLElement).querySelector('source')?.getAttribute('src') ?? null }) }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['video', mergeAttributes(HTMLAttributes, { controls: '', playsinline: '' })]
  },
})

export function RichTextEditor({ initialHtml, onChange, onError }: { initialHtml: string; onChange: (html: string) => void; onError: (message: string) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
      Image.configure({ inline: false }),
      TableKit.configure({ table: { resizable: false } }),
      Video,
    ],
    content: initialHtml,
    editorProps: { attributes: { class: 'academy-prose min-h-[420px] px-4 py-4 outline-none sm:px-6', 'aria-label': 'Article body' } },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  })

  return <div className="overflow-hidden rounded-card border border-border bg-surface focus-within:border-text focus-within:ring-2 focus-within:ring-text/10">
    {editor && <Toolbar editor={editor} onError={onError} />}
    <EditorContent editor={editor} />
  </div>
}

function Toolbar({ editor, onError }: { editor: Editor; onError: (message: string) => void }) {
  const imageInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<string | null>(null)
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      h2: current.isActive('heading', { level: 2 }), h3: current.isActive('heading', { level: 3 }),
      bold: current.isActive('bold'), italic: current.isActive('italic'), underline: current.isActive('underline'),
      link: current.isActive('link'), bullet: current.isActive('bulletList'), ordered: current.isActive('orderedList'), quote: current.isActive('blockquote'),
      table: current.isActive('table'), canUndo: current.can().undo(), canRedo: current.can().redo(),
    }),
  })

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Link URL', previous ?? 'https://')
    if (url === null) return
    if (!url.trim()) return void editor.chain().focus().extendMarkRange('link').unsetLink().run()
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(url.trim())) return onError('Links must start with https://, http://, mailto: or tel:.')
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const upload = async (file: File | undefined, kind: 'image' | 'video') => {
    if (!file) return
    setUploading(kind)
    try {
      const url = await uploadAcademyMedia(file, kind)
      if (kind === 'image') editor.chain().focus().setImage({ src: url, alt: file.name.replace(/\.[^.]+$/, '') }).run()
      else editor.chain().focus().insertContent({ type: 'video', attrs: { src: url } }).run()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Upload failed.')
    } finally {
      setUploading(null)
    }
  }

  const s = state!
  return <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-border bg-surface p-1.5">
    <Button icon={Heading2} label="Heading" active={s.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
    <Button icon={Heading3} label="Subheading" active={s.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
    <Divider />
    <Button icon={Bold} label="Bold" active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
    <Button icon={Italic} label="Italic" active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
    <Button icon={Underline} label="Underline" active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()} />
    <Button icon={Link2} label="Link" active={s.link} onClick={setLink} />
    {s.link && <Button icon={Unlink} label="Remove link" onClick={() => editor.chain().focus().unsetLink().run()} />}
    <Divider />
    <Button icon={List} label="Bulleted list" active={s.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()} />
    <Button icon={ListOrdered} label="Numbered list" active={s.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
    <Button icon={Quote} label="Quote" active={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
    <Button icon={Minus} label="Divider line" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
    <Divider />
    <Button icon={ImagePlus} label={uploading === 'image' ? 'Uploading image…' : 'Insert image'} disabled={uploading !== null} onClick={() => imageInput.current?.click()} />
    <Button icon={Clapperboard} label={uploading === 'video' ? 'Uploading video…' : 'Insert video (MP4)'} disabled={uploading !== null} onClick={() => videoInput.current?.click()} />
    <Button icon={Table} label={s.table ? 'Delete table' : 'Insert table'} active={s.table} onClick={() => s.table ? editor.chain().focus().deleteTable().run() : editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
    {s.table && <>
      <TextButton label="+ Row" onClick={() => editor.chain().focus().addRowAfter().run()} />
      <TextButton label="− Row" onClick={() => editor.chain().focus().deleteRow().run()} />
      <TextButton label="+ Column" onClick={() => editor.chain().focus().addColumnAfter().run()} />
      <TextButton label="− Column" onClick={() => editor.chain().focus().deleteColumn().run()} />
    </>}
    <Divider />
    <Button icon={Undo2} label="Undo" disabled={!s.canUndo} onClick={() => editor.chain().focus().undo().run()} />
    <Button icon={Redo2} label="Redo" disabled={!s.canRedo} onClick={() => editor.chain().focus().redo().run()} />
    {uploading && <span className="ml-2 text-xs text-text-muted">Uploading {uploading}…</span>}
    <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void upload(event.target.files?.[0], 'image'); event.target.value = '' }} />
    <input ref={videoInput} type="file" accept="video/mp4" className="hidden" onChange={(event) => { void upload(event.target.files?.[0], 'video'); event.target.value = '' }} />
  </div>
}

function Button({ icon, label, active = false, disabled = false, onClick }: { icon: IconNode; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={onClick} className={`grid h-8 w-8 place-items-center rounded text-text-muted hover:bg-bg hover:text-text disabled:opacity-30 ${active ? 'bg-neutral-200 text-text' : ''}`}><MorphIcon icon={icon} className="h-4 w-4" /></button>
}

function TextButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={onClick} className="h-8 rounded px-2 text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">{label}</button>
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
}
