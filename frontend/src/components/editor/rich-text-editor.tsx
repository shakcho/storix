'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import { BubbleMenu, FloatingMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import Typography from '@tiptap/extension-typography';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Superscript from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import { MathExtension } from './extensions/math-extension';
import { MermaidExtension } from './extensions/mermaid-extension';
import { SceneBreak } from './extensions/scene-break';
import 'katex/dist/katex.min.css';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Heading1,
  Heading2,
  Link as LinkIcon,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Plus,
  SeparatorHorizontal,
  Superscript as SuperscriptIcon,
  Subscript as SubscriptIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useEffect, forwardRef, useImperativeHandle, useCallback, useRef } from 'react';
import { projectApi } from '@/lib/api';
import { useAuth } from '@clerk/nextjs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sparkles, PenTool, RefreshCw, FileText } from 'lucide-react';

interface AIOptions {
  creativity: number;
  length: number;
  proseMode: string;
  keyDetails: string;
}

interface RichTextEditorProps {
  content?: string;
  placeholder?: string;
  onChange?: (content: string) => void;
  onWordCountChange?: (count: number) => void;
  onSaved?: () => void;
  className?: string;
  editable?: boolean;
  projectId?: string;
  chapterId?: string;
  enableAutoSave?: boolean;
}

export const RichTextEditor = forwardRef<any, RichTextEditorProps>(
  (
    {
      content = '',
      placeholder = 'Start writing...',
      onChange,
      onWordCountChange,
      onSaved,
      className,
      editable = true,
      projectId,
      chapterId,
      enableAutoSave = true,
    },
    ref
  ) => {
    const [selectedText, setSelectedText] = useState('');
    const [showAIOptions, setShowAIOptions] = useState(false);
    const [aiAction, setAiAction] = useState<'write' | 'rewrite' | 'describe' | null>(null);
    const [aiOptions, setAiOptions] = useState<AIOptions>({
      creativity: 5,
      length: 100,
      proseMode: 'balanced',
      keyDetails: '',
    });
    const [isAILoading, setIsAILoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [savedFlash, setSavedFlash] = useState(false);
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const { getToken } = useAuth();

    // Briefly flash "Saved" after each successful save, then fade out — so the
    // confirmation is transient rather than a permanently displayed status line.
    useEffect(() => {
      if (!lastSaved) return;
      setSavedFlash(true);
      const t = setTimeout(() => setSavedFlash(false), 2000);
      return () => clearTimeout(t);
    }, [lastSaved]);

    const autoSave = useCallback(
      async (content: string) => {
        if (!enableAutoSave || !projectId || !content) return;

        try {
          setIsSaving(true);

          const token = (await getToken()) || undefined;

          if (chapterId) {
            // Save to chapter
            await projectApi.updateChapter(projectId, chapterId, { content }, token);
          } else {
            // Save to project content
            await projectApi.updateContent(projectId, content, token);
          }

          setLastSaved(new Date());
          onSaved?.();
        } catch (error) {
          console.error('Error auto-saving:', error);
        } finally {
          setIsSaving(false);
        }
      },
      [enableAutoSave, projectId, chapterId, getToken, onSaved]
    );

    const debouncedSave = useCallback(
      (content: string) => {
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current);
        }

        saveTimeoutRef.current = setTimeout(() => {
          autoSave(content);
        }, 2000); // Save after 2 seconds of inactivity
      },
      [autoSave]
    );

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: {
            levels: [1, 2, 3],
          },
          // Replaced by the custom SceneBreak node (three-dot section break).
          horizontalRule: false,
        }),
        Placeholder.configure({
          placeholder,
        }),
        CharacterCount.configure({
          limit: 1000000, // 1M characters
        }),
        Typography,
        Link.configure({
          openOnClick: false,
          HTMLAttributes: {
            class: 'text-primary underline cursor-pointer',
          },
        }),
        Image.configure({
          HTMLAttributes: {
            class: 'max-w-full h-auto rounded-lg',
          },
        }),
        // Manuscript alignment: applies to paragraphs and headings, with justify
        // available for a typeset, book-like look. Underline & HorizontalRule
        // (scene break) ship with StarterKit and need no separate extension.
        TextAlign.configure({
          types: ['heading', 'paragraph'],
          alignments: ['left', 'center', 'right', 'justify'],
        }),
        // Superscript / subscript for "x²" (to-the-power-of) and "H₂O" style text.
        // The two are mutually exclusive — toggling one clears the other.
        Superscript,
        Subscript,
        SceneBreak,
        MathExtension,
        MermaidExtension,
      ],
      content,
      editable,
      immediatelyRender: false,
      onCreate: ({ editor }) => {
        // Emit the count for the loaded content immediately so consumers (e.g. the
        // sidebar/stats) reflect the right number before the first keystroke.
        onWordCountChange?.(editor.storage.characterCount.words());
      },
      onUpdate: ({ editor }) => {
        const html = editor.getHTML();
        const wordCount = editor.storage.characterCount.words();

        onChange?.(html);
        onWordCountChange?.(wordCount);

        // Auto-save if enabled
        if (enableAutoSave && projectId) {
          debouncedSave(html);
        }
      },
      onSelectionUpdate: ({ editor }) => {
        // Track the current selection text for the AI options dialog preview.
        const { from, to } = editor.state.selection;
        setSelectedText(from === to ? '' : editor.state.doc.textBetween(from, to, ' '));
      },
    });

    useImperativeHandle(ref, () => editor, [editor]);

    // AI Service Functions
    const callAIService = async (
      action: 'write' | 'rewrite' | 'describe',
      text: string,
      options: AIOptions
    ) => {
      setIsAILoading(true);

      try {
        // Simulate AI API call - replace with actual API call
        const prompt = generatePrompt(action, text, options);

        // Mock response - replace with actual API call
        await new Promise((resolve) => setTimeout(resolve, 2000));

        let response = '';
        switch (action) {
          case 'write':
            response = `Here's a creative piece based on your request: "${text}". The writing flows naturally with ${options.proseMode} prose style, incorporating the key details you provided.`;
            break;
          case 'rewrite':
            response = `Here's a rewritten version of your text: "${text}". I've enhanced it with better flow, improved clarity, and more engaging language while maintaining your original meaning.`;
            break;
          case 'describe':
            response = `Here's a detailed description based on: "${text}". I've expanded this into a rich, vivid description that brings the scene to life with sensory details and atmospheric elements.`;
            break;
        }

        // Replace selected text with AI response
        if (editor) {
          const { from, to } = editor.state.selection;
          editor.chain().focus().deleteRange({ from, to }).insertContent(response).run();
        }
      } catch (error) {
        console.error('AI service error:', error);
        // Handle error - could show toast notification
      } finally {
        setIsAILoading(false);
        setShowAIOptions(false);
        setAiAction(null);
      }
    };

    const generatePrompt = (
      action: 'write' | 'rewrite' | 'describe',
      text: string,
      options: AIOptions
    ) => {
      const creativityLevel =
        options.creativity === 1
          ? 'very conservative'
          : options.creativity === 10
            ? 'highly creative'
            : options.creativity <= 3
              ? 'conservative'
              : options.creativity <= 7
                ? 'balanced'
                : 'creative';

      const proseStyle =
        options.proseMode === 'formal'
          ? 'formal academic style'
          : options.proseMode === 'casual'
            ? 'casual conversational style'
            : options.proseMode === 'poetic'
              ? 'poetic lyrical style'
              : 'balanced professional style';

      let basePrompt = '';
      switch (action) {
        case 'write':
          basePrompt = `Write new content based on: "${text}". `;
          break;
        case 'rewrite':
          basePrompt = `Rewrite and improve this text: "${text}". `;
          break;
        case 'describe':
          basePrompt = `Create a detailed description based on: "${text}". `;
          break;
      }

      return `${basePrompt}Use a ${creativityLevel} approach with ${proseStyle}. Target approximately ${options.length} words. ${options.keyDetails ? `Additional context: ${options.keyDetails}` : ''}`;
    };

    const handleAIAction = (action: 'write' | 'rewrite' | 'describe') => {
      setAiAction(action);
      setShowAIOptions(true);
    };

    const insertLink = () => {
      if (!editor) return;
      const previous = editor.getAttributes('link').href as string | undefined;
      const url = window.prompt('Link URL', previous || 'https://');
      if (url === null) return;
      if (url === '') {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        return;
      }
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    };

    const insertImage = () => {
      if (!editor) return;
      const url = window.prompt('Image URL');
      if (url) editor.chain().focus().setImage({ src: url }).run();
    };

    if (!editor) {
      return (
        <div className={cn('flex h-full flex-col bg-background', className)}>
          <div className="flex-1 p-4">
            <div className="animate-pulse">
              <div className="mb-2 h-4 w-3/4 rounded bg-muted"></div>
              <div className="mb-2 h-4 w-1/2 rounded bg-muted"></div>
              <div className="h-4 w-2/3 rounded bg-muted"></div>
            </div>
          </div>
        </div>
      );
    }

    // A quiet pill button used inside the floating menus.
    const MenuButton = ({
      onClick,
      isActive = false,
      disabled = false,
      title,
      children,
    }: {
      onClick: () => void;
      isActive?: boolean;
      disabled?: boolean;
      title?: string;
      children: React.ReactNode;
    }) => (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors',
          'hover:bg-accent hover:text-accent-foreground disabled:opacity-40',
          isActive ? 'bg-accent text-accent-foreground' : 'text-popover-foreground'
        )}
      >
        {children}
      </button>
    );

    const MenuDivider = () => <div className="mx-0.5 h-5 w-px shrink-0 bg-border/70" />;

    return (
      <div className={cn('relative flex h-full flex-col bg-background', className)}>
        {/* Selection bubble — appears over highlighted text, Medium-style: inline
          formatting, structure, alignment, link, and AI, with nothing pinned to
          the page when you're just writing. */}
        {editable && (
          <BubbleMenu
            editor={editor}
            // Render into <body> with a viewport-relative strategy so the popup is
            // positioned against the selection rather than a transformed ancestor
            // (the workspace animates panels with framer-motion, which breaks
            // absolute positioning against an offset parent).
            appendTo={typeof document !== 'undefined' ? document.body : undefined}
            options={{ strategy: 'fixed', placement: 'top' }}
            className="z-[9999] flex items-center gap-0.5 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl"
          >
            <MenuButton
              onClick={() => editor.chain().focus().toggleBold().run()}
              isActive={editor.isActive('bold')}
              title="Bold"
            >
              <Bold className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleItalic().run()}
              isActive={editor.isActive('italic')}
              title="Italic"
            >
              <Italic className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              isActive={editor.isActive('underline')}
              title="Underline"
            >
              <Underline className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleStrike().run()}
              isActive={editor.isActive('strike')}
              title="Strikethrough"
            >
              <Strikethrough className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              isActive={editor.isActive('superscript')}
              title="Superscript (to the power of)"
            >
              <SuperscriptIcon className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              isActive={editor.isActive('subscript')}
              title="Subscript"
            >
              <SubscriptIcon className="h-4 w-4" />
            </MenuButton>

            <MenuDivider />

            <MenuButton
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              isActive={editor.isActive('heading', { level: 1 })}
              title="Heading 1"
            >
              <Heading1 className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              isActive={editor.isActive('heading', { level: 2 })}
              title="Heading 2"
            >
              <Heading2 className="h-4 w-4" />
            </MenuButton>
            <MenuButton
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              isActive={editor.isActive('blockquote')}
              title="Quote"
            >
              <Quote className="h-4 w-4" />
            </MenuButton>

            <MenuDivider />

            {/* Alignment */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="Alignment"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  {editor.isActive({ textAlign: 'center' }) ? (
                    <AlignCenter className="h-4 w-4" />
                  ) : editor.isActive({ textAlign: 'right' }) ? (
                    <AlignRight className="h-4 w-4" />
                  ) : editor.isActive({ textAlign: 'justify' }) ? (
                    <AlignJustify className="h-4 w-4" />
                  ) : (
                    <AlignLeft className="h-4 w-4" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onClick={() => editor.chain().focus().setTextAlign('left').run()}>
                  <AlignLeft className="mr-2 h-4 w-4" /> Left
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => editor.chain().focus().setTextAlign('center').run()}
                >
                  <AlignCenter className="mr-2 h-4 w-4" /> Center
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => editor.chain().focus().setTextAlign('right').run()}
                >
                  <AlignRight className="mr-2 h-4 w-4" /> Right
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                >
                  <AlignJustify className="mr-2 h-4 w-4" /> Justify
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <MenuButton onClick={insertLink} isActive={editor.isActive('link')} title="Link">
              <LinkIcon className="h-4 w-4" />
            </MenuButton>

            <MenuDivider />

            {/* AI */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  disabled={isAILoading}
                  title="AI assistant"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-medium">AI</span>
                  {isAILoading && (
                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel>AI actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleAIAction('write')}>
                  <PenTool className="mr-2 h-4 w-4" /> Write
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleAIAction('rewrite')}>
                  <RefreshCw className="mr-2 h-4 w-4" /> Rewrite
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleAIAction('describe')}>
                  <FileText className="mr-2 h-4 w-4" /> Describe
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </BubbleMenu>
        )}

        {/* Insert ("+") menu — appears at the start of an empty line, Medium-style.
          This is where structural inserts like a scene break live. */}
        {editable && (
          <FloatingMenu
            editor={editor}
            appendTo={typeof document !== 'undefined' ? document.body : undefined}
            options={{ strategy: 'fixed', placement: 'left-start' }}
            className="z-[9999] flex items-center"
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="Insert"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="bottom" className="w-48">
                <DropdownMenuLabel>Insert</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => editor.chain().focus().setHorizontalRule().run()}>
                  <SeparatorHorizontal className="mr-2 h-4 w-4" /> Scene / section break
                </DropdownMenuItem>
                <DropdownMenuItem onClick={insertImage}>
                  <ImageIcon className="mr-2 h-4 w-4" /> Image
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                >
                  <Heading2 className="mr-2 h-4 w-4" /> Heading
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().toggleBlockquote().run()}>
                  <Quote className="mr-2 h-4 w-4" /> Quote
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().toggleBulletList().run()}>
                  <List className="mr-2 h-4 w-4" /> Bulleted list
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.chain().focus().toggleOrderedList().run()}>
                  <ListOrdered className="mr-2 h-4 w-4" /> Numbered list
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </FloatingMenu>
        )}

        {/* AI Options Dialog */}
        <Dialog open={showAIOptions} onOpenChange={setShowAIOptions}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                AI{' '}
                {aiAction === 'write' ? 'Write' : aiAction === 'rewrite' ? 'Rewrite' : 'Describe'}{' '}
                Options
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Selected Text Preview */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Selected Text</Label>
                <div className="max-h-20 overflow-y-auto rounded-md bg-muted p-3 text-sm text-muted-foreground">
                  {selectedText || 'No text selected'}
                </div>
              </div>

              {/* Creativity Slider */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Creativity Level</Label>
                <div className="space-y-2">
                  <Slider
                    value={[aiOptions.creativity]}
                    onValueChange={(value: number[]) =>
                      setAiOptions((prev) => ({ ...prev, creativity: value[0] }))
                    }
                    max={10}
                    min={1}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Conservative</span>
                    <span className="font-medium">{aiOptions.creativity}/10</span>
                    <span>Creative</span>
                  </div>
                </div>
              </div>

              {/* Length Input */}
              <div className="space-y-2">
                <Label htmlFor="length" className="text-sm font-medium">
                  Length (words)
                </Label>
                <Input
                  id="length"
                  type="number"
                  value={aiOptions.length}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setAiOptions((prev) => ({ ...prev, length: parseInt(e.target.value) || 100 }))
                  }
                  min={10}
                  max={1000}
                  className="w-full"
                />
              </div>

              {/* Prose Mode Select */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Prose Mode</Label>
                <Select
                  value={aiOptions.proseMode}
                  onValueChange={(value: string) =>
                    setAiOptions((prev) => ({ ...prev, proseMode: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="formal">Formal</SelectItem>
                    <SelectItem value="casual">Casual</SelectItem>
                    <SelectItem value="poetic">Poetic</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Key Details Textarea */}
              <div className="space-y-2">
                <Label htmlFor="keyDetails" className="text-sm font-medium">
                  Key Details (Optional)
                </Label>
                <Textarea
                  id="keyDetails"
                  placeholder="Add any specific context, style preferences, or additional details..."
                  value={aiOptions.keyDetails}
                  onChange={(e) =>
                    setAiOptions((prev) => ({ ...prev, keyDetails: e.target.value }))
                  }
                  className="min-h-[80px] resize-none"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAIOptions(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => aiAction && callAIService(aiAction, selectedText, aiOptions)}
                disabled={isAILoading || !selectedText.trim()}
              >
                {isAILoading ? (
                  <>
                    <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Processing...
                  </>
                ) : (
                  `Apply ${aiAction === 'write' ? 'Write' : aiAction === 'rewrite' ? 'Rewrite' : 'Describe'}`
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Editor Content — constrained to a comfortable reading measure
          (~65 characters) and centered, the way a manuscript page reads.
          Type size / line-height come from .story-content in globals.css. */}
        <div className="flex-1 overflow-auto" id="editor-content">
          <EditorContent
            editor={editor}
            className="h-full max-w-none focus:outline-none [&_.ProseMirror]:m-0 [&_.ProseMirror]:mx-auto [&_.ProseMirror]:min-h-full [&_.ProseMirror]:w-full [&_.ProseMirror]:max-w-[80ch] [&_.ProseMirror]:cursor-text [&_.ProseMirror]:px-6 [&_.ProseMirror]:pb-16 [&_.ProseMirror]:pt-4 [&_.ProseMirror]:outline-none [&_.ProseMirror]:focus:outline-none sm:[&_.ProseMirror]:px-8"
          />
        </div>

        {/* Save state — a quiet, transient note instead of a permanent status
          bar. Visible only while saving and for ~2s after; otherwise nothing
          competes with the words. Word/character counts live in the workspace,
          not pinned under every line of prose. */}
        {editable && (isSaving || savedFlash) && (
          <div className="pointer-events-none absolute right-4 top-3 z-20 text-xs text-muted-foreground/70">
            {isSaving ? 'Saving…' : 'Saved'}
          </div>
        )}
      </div>
    );
  }
);

RichTextEditor.displayName = 'RichTextEditor';
