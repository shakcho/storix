'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { StoryEditorWrapper } from '@/components/editor/story-editor-wrapper';
import { AIChat } from '@/components/chat/ai-chat';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Sparkles,
  Eye,
  EyeOff,
  Feather,
  BookOpen,
  Plus,
  ChevronRight,
  ChevronDown,
  FileText,
  Globe,
  Search,
  MoreVertical,
  Trash2,
  Upload,
} from 'lucide-react';
import { RichTextEditor } from '../editor/rich-text-editor';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { ImportDialog } from '@/components/project/import-dialog';
import {
  useChapters,
  useCreateChapter,
  useUpdateChapter,
  useDeleteChapter,
} from '@/hooks/use-chapters';
import { useUpdateProject } from '@/hooks/use-projects';
import { useProjectResearch } from '@/hooks/use-research';
import { useQueryClient } from '@tanstack/react-query';

interface ProjectWorkspaceProps {
  projectId: string;
  projectTitle?: string;
  onBack?: () => void;
}

type ViewMode = 'write' | 'bible' | 'research';

export function EnhancedProjectWorkspace({
  projectId,
  projectTitle = 'Untitled',
  onBack,
}: ProjectWorkspaceProps) {
  const editorRef = useRef<any>(null);
  const [wordCount, setWordCount] = useState(0);
  const [showToolbar, setShowToolbar] = useState(true);
  // The left sidebar shows in normal mode and is hidden in focus mode (there's
  // no separate toggle — focus mode is the single control for chrome).
  const [showAIChat, setShowAIChat] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('write');
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [chatWidth, setChatWidth] = useState(380);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showReplaceDialog, setShowReplaceDialog] = useState(false);
  // Bumped after a content-replacing import to force the editor to remount with fresh content.
  const [editorReloadKey, setEditorReloadKey] = useState(0);

  // Real data from the backend.
  const { data: chapters = [], isLoading: chaptersLoading } = useChapters(projectId);
  const createChapter = useCreateChapter(projectId);
  const updateChapter = useUpdateChapter(projectId);
  const deleteChapter = useDeleteChapter(projectId);
  const { data: research = [], isLoading: researchLoading } = useProjectResearch(projectId);
  const updateProject = useUpdateProject();
  const queryClient = useQueryClient();

  // Editable project title shown in the workspace header. Synced from the prop
  // (which comes from the project query) and persisted on blur/Enter.
  const [projectTitleDraft, setProjectTitleDraft] = useState(projectTitle);

  useEffect(() => {
    setProjectTitleDraft(projectTitle);
  }, [projectTitle]);

  const commitProjectTitle = () => {
    const next = projectTitleDraft.trim();
    if (!next || next === projectTitle) {
      setProjectTitleDraft(projectTitle);
      return;
    }
    updateProject.mutate({ id: projectId, data: { title: next } });
  };

  // Draft of the active chapter's title while it's being edited in the editor
  // header. Kept local so typing stays snappy; persisted on blur/Enter.
  const [titleDraft, setTitleDraft] = useState('');
  // Optional chapter sub-header (section). `subtitleOpen` is true when the
  // chapter already has one or the user just chose to add one.
  const [subtitleDraft, setSubtitleDraft] = useState('');
  const [subtitleOpen, setSubtitleOpen] = useState(false);

  // Select the first chapter once chapters load (and whenever the active one
  // disappears, e.g. after a delete). An empty string means "no chapter" — the
  // editor then autosaves to the project body instead of a chapter.
  useEffect(() => {
    if (chapters.length === 0) return;
    if (!activeChapterId || !chapters.some((c) => c.id === activeChapterId)) {
      setActiveChapterId(chapters[0].id);
    }
  }, [chapters, activeChapterId]);

  // First-time experience: a project that has no chapters yet starts with a
  // "Chapter 1" so the writer immediately gets the chapter title / sub-header /
  // body layout (and a sidebar entry) instead of an undifferentiated page.
  // Guarded so it only fires once and never duplicates.
  const autoCreatedChapterRef = useRef(false);
  useEffect(() => {
    if (chaptersLoading || chapters.length > 0) return;
    if (autoCreatedChapterRef.current || createChapter.isPending) return;
    autoCreatedChapterRef.current = true;
    createChapter.mutate(
      { title: 'Chapter 1', order: 1 },
      {
        onSuccess: (chapter) => setActiveChapterId(chapter.id),
        onError: () => {
          autoCreatedChapterRef.current = false;
        },
      }
    );
  }, [chaptersLoading, chapters.length]);

  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['chapters', 'bible'])
  );

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return date.toLocaleDateString();
  };

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(section)) {
        newSet.delete(section);
      } else {
        newSet.add(section);
      }
      return newSet;
    });
  };

  const addNewChapter = () => {
    createChapter.mutate(
      { title: `Chapter ${chapters.length + 1}`, order: chapters.length + 1 },
      {
        onSuccess: (chapter) => {
          // Make sure the Chapters list is open so the new chapter is visible
          // at the bottom, switch the editor to it, and write to it.
          setExpandedSections((prev) => new Set(prev).add('chapters'));
          setViewMode('write');
          setActiveChapterId(chapter.id);
        },
        onError: (error) => {
          console.error('Failed to create chapter:', error);
        },
      }
    );
  };

  const activeChapter = chapters.find((c) => c.id === activeChapterId);

  // Keep the editable title/sub-header drafts in sync with the active chapter.
  useEffect(() => {
    setTitleDraft(activeChapter?.title ?? '');
    setSubtitleDraft(activeChapter?.subtitle ?? '');
    setSubtitleOpen(!!activeChapter?.subtitle);
  }, [activeChapter?.id, activeChapter?.title, activeChapter?.subtitle]);

  // Persist a renamed chapter title. Trims, ignores no-ops/empties (reverting to
  // the stored title), then saves — invalidation refreshes the sidebar list.
  const commitTitle = () => {
    if (!activeChapter) return;
    const next = titleDraft.trim();
    if (!next || next === activeChapter.title) {
      setTitleDraft(activeChapter.title);
      return;
    }
    updateChapter.mutate({ chapterId: activeChapter.id, data: { title: next } });
  };

  // Persist the chapter sub-header. Empty clears it (and collapses the field).
  const commitSubtitle = () => {
    if (!activeChapter) return;
    const next = subtitleDraft.trim();
    if (next === (activeChapter.subtitle ?? '')) {
      if (!next) setSubtitleOpen(false);
      return;
    }
    updateChapter.mutate({ chapterId: activeChapter.id, data: { subtitle: next } });
    if (!next) setSubtitleOpen(false);
  };

  // Replace the active chapter's content with imported HTML. Updates the cache
  // synchronously, then bumps the editor key so it remounts with the new content.
  const replaceActiveChapterContent = async (html: string) => {
    if (!activeChapter) return;
    const chapterId = activeChapter.id;
    await updateChapter.mutateAsync({ chapterId, data: { content: html } });
    queryClient.setQueryData<typeof chapters>(['chapters', projectId], (old) =>
      old?.map((c) => (c.id === chapterId ? { ...c, content: html } : c))
    );
    setEditorReloadKey((k) => k + 1);
  };

  const removeChapter = (chapterId: string) => {
    deleteChapter.mutate(chapterId, {
      onSuccess: () => {
        // If the deleted chapter was active, fall back to the first remaining
        // one (the load effect also covers this once the list refreshes).
        if (chapterId === activeChapterId) {
          const next = chapters.find((c) => c.id !== chapterId);
          setActiveChapterId(next?.id ?? '');
        }
      },
      onError: (error) => {
        console.error('Failed to delete chapter:', error);
      },
    });
  };

  // Animation primitives. Strong ease-out curve (matches the `ease-out-strong`
  // Tailwind token) and a reduced-motion switch that keeps opacity fades but
  // drops all travel/scale so motion-sensitive users get a calm experience.
  const reduceMotion = useReducedMotion();
  const ease = [0.23, 1, 0.32, 1] as const;
  const rise = reduceMotion ? 0 : 12;
  // Panels that open/close (sidebars + AI chat). A smooth eased tween rather
  // than a spring, so they glide in without any overshoot/bounce.
  const panelTransition = { duration: 0.28, ease } as const;

  return (
    <div className={cn('relative flex h-screen flex-col overflow-hidden bg-background')}>
      {/* A single, very subtle wash in normal mode; nothing at all in focus
          mode. The two big blurred color circles were dropped — heavy GPU blur
          for pure decoration that distracts from writing. */}
      {!isFocusMode && (
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-background via-background to-accent/5" />
      )}

      {/* Top Navigation Bar */}
      <AnimatePresence>
        {(!isFocusMode || showToolbar) && (
          <motion.header
            initial={{ y: -rise, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -rise, opacity: 0 }}
            transition={{ duration: 0.25, ease }}
            className="z-40 shrink-0 border-b border-border/50 bg-card/80 backdrop-blur-xl"
          >
            <div className="px-6 py-4">
              <div className="flex items-center justify-between">
                {/* Left Section */}
                <div className="flex items-center gap-4">
                  {onBack && !isFocusMode && (
                    <motion.div whileTap={{ scale: 0.97 }}>
                      <Button variant="ghost" size="sm" onClick={onBack} className="gap-2">
                        <ArrowLeft className="h-4 w-4" />
                        Dashboard
                      </Button>
                    </motion.div>
                  )}

                  <div className="flex min-w-0 items-center gap-2.5">
                    <Feather className="h-5 w-5 shrink-0 text-primary" />
                    <input
                      value={projectTitleDraft}
                      onChange={(e) => setProjectTitleDraft(e.target.value)}
                      onBlur={commitProjectTitle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.currentTarget.blur();
                        } else if (e.key === 'Escape') {
                          setProjectTitleDraft(projectTitle);
                          e.currentTarget.blur();
                        }
                      }}
                      aria-label="Project title"
                      placeholder="Untitled"
                      className="-mx-1.5 min-w-0 max-w-[40ch] truncate rounded-md bg-transparent px-1.5 py-0.5 text-base font-semibold tracking-tight outline-none transition-colors placeholder:text-muted-foreground/50 hover:bg-secondary/40 focus:bg-secondary/60"
                    />
                  </div>
                </div>

                {/* Right Section — one compact toolbar: an icon-only mode
                    switcher, then the writing actions. Labels live in tooltips
                    so the bar stays quiet and the center stays empty. */}
                <div className="flex items-center gap-1.5">
                  {!isFocusMode && (
                    <>
                      <div className="flex items-center gap-0.5 rounded-lg bg-secondary/50 p-0.5">
                        <Button
                          variant={viewMode === 'write' ? 'default' : 'ghost'}
                          size="icon"
                          className="h-8 w-8"
                          title="Write"
                          aria-label="Write"
                          onClick={() => setViewMode('write')}
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                        <Button
                          variant={viewMode === 'bible' ? 'default' : 'ghost'}
                          size="icon"
                          className="h-8 w-8"
                          title="Story Bible"
                          aria-label="Story Bible"
                          onClick={() => setViewMode('bible')}
                        >
                          <BookOpen className="h-4 w-4" />
                        </Button>
                        <Button
                          variant={viewMode === 'research' ? 'default' : 'ghost'}
                          size="icon"
                          className="h-8 w-8"
                          title="Research"
                          aria-label="Research"
                          onClick={() => setViewMode('research')}
                        >
                          <Search className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="mx-1 h-6 w-px bg-border/60" />

                      {viewMode === 'write' && activeChapter && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9"
                          title="Import file into this chapter (replaces content)"
                          aria-label="Import file into this chapter"
                          onClick={() => setShowReplaceDialog(true)}
                        >
                          <Upload className="h-5 w-5" />
                        </Button>
                      )}
                    </>
                  )}

                  {/* AI assistant + focus toggle stay available in focus mode. */}
                  <Button
                    variant={showAIChat ? 'default' : 'ghost'}
                    size="icon"
                    className="h-9 w-9"
                    title="AI Assistant"
                    aria-label="AI Assistant"
                    onClick={() => setShowAIChat(!showAIChat)}
                  >
                    <Sparkles className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    title={isFocusMode ? 'Exit focus mode' : 'Focus mode'}
                    aria-label={isFocusMode ? 'Exit focus mode' : 'Focus mode'}
                    onClick={() => setIsFocusMode(!isFocusMode)}
                  >
                    {isFocusMode ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                  </Button>
                </div>
              </div>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* Body row — fills the height left by the header; the writing column
          scrolls inside it while the header stays pinned. */}
      <div className="relative flex min-h-0 flex-1">
        {/* Left Sidebar - Navigator */}
        <AnimatePresence>
          {!isFocusMode && (
            <motion.aside
              initial={{ width: reduceMotion ? 320 : 0, opacity: reduceMotion ? 1 : 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : panelTransition}
              className="shrink-0 overflow-hidden border-r border-border/50 bg-card/80 backdrop-blur-xl"
            >
              {/* Fixed-width flex column so the content doesn't reflow while the
                  aside's width animates — the writing column then expands/collapses
                  smoothly instead of snapping when focus mode toggles. */}
              <div className="flex h-full w-80 flex-col">
                <div className="flex-1 space-y-6 overflow-y-auto p-6">
                  {/* Chapters Section */}
                  <div>
                    <div
                      className="mb-3 flex cursor-pointer items-center justify-between"
                      onClick={() => toggleSection('chapters')}
                    >
                      <div className="flex items-center gap-2">
                        {expandedSections.has('chapters') ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                        <h3 className="text-sm font-semibold">Chapters</h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Import chapters from .docx / .pdf"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowImportDialog(true);
                          }}
                        >
                          <Upload className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Add chapter"
                          disabled={createChapter.isPending}
                          onClick={(e) => {
                            e.stopPropagation();
                            addNewChapter();
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {expandedSections.has('chapters') && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease }}
                          className="space-y-1"
                        >
                          {chaptersLoading && (
                            <p className="px-3 py-2 text-xs text-muted-foreground">
                              Loading chapters…
                            </p>
                          )}
                          {!chaptersLoading && chapters.length === 0 && (
                            <p className="px-3 py-2 text-xs text-muted-foreground">
                              No chapters yet. Use + to add one.
                            </p>
                          )}
                          {chapters.map((chapter) => (
                            <motion.div
                              key={chapter.id}
                              className={cn(
                                'group flex cursor-pointer items-center justify-between rounded-lg p-3 transition-colors',
                                activeChapterId === chapter.id
                                  ? 'bg-primary/10 text-primary'
                                  : 'hover:bg-secondary/50'
                              )}
                              onClick={() => setActiveChapterId(chapter.id)}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <FileText className="h-4 w-4 flex-shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-medium">
                                    {chapter.title}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {(activeChapterId === chapter.id
                                      ? wordCount
                                      : chapter.wordCount
                                    ).toLocaleString()}{' '}
                                    words
                                  </div>
                                </div>
                              </div>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onSelect={() => removeChapter(chapter.id)}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete chapter
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </motion.div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Story Bible Section */}
                  <div>
                    <div
                      className="mb-3 flex cursor-pointer items-center justify-between"
                      onClick={() => toggleSection('bible')}
                    >
                      <div className="flex items-center gap-2">
                        {expandedSections.has('bible') ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                        <h3 className="text-sm font-semibold">Story Bible</h3>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>

                    <AnimatePresence>
                      {expandedSections.has('bible') && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease }}
                          className="space-y-1"
                        >
                          <button
                            className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-secondary/50"
                            onClick={() => setViewMode('bible')}
                          >
                            <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">Open story bible</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Research Section — only in the research view */}
                  {viewMode === 'research' && (
                    <div>
                      <div
                        className="mb-3 flex cursor-pointer items-center justify-between"
                        onClick={() => toggleSection('research')}
                      >
                        <div className="flex items-center gap-2">
                          {expandedSections.has('research') ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                          <h3 className="text-sm font-semibold">Research</h3>
                        </div>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>

                      <AnimatePresence>
                        {expandedSections.has('research') && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease }}
                            className="space-y-1"
                          >
                            {researchLoading && (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                Loading research…
                              </p>
                            )}
                            {!researchLoading && research.length === 0 && (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                No research files yet.
                              </p>
                            )}
                            {research.map((item) => {
                              const Icon = item.fileType === 'link' ? Globe : FileText;
                              return (
                                <div
                                  key={item.id}
                                  className="flex cursor-pointer items-center gap-3 rounded-lg p-3 transition-colors hover:bg-secondary/50"
                                  onClick={() => setViewMode('research')}
                                >
                                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                                  <span className="truncate text-sm">{item.title}</span>
                                </div>
                              );
                            })}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Project Stats — pinned at the bottom, styled like the dashboard sidebar footer */}
                <div className="border-t border-border/50 p-4">
                  <div className="flex items-center gap-3 rounded-lg bg-secondary/40 px-3 py-2.5">
                    <div className="shrink-0 rounded-lg bg-primary/10 p-2">
                      <Feather className="h-4 w-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-tight">
                        {chapters
                          .reduce(
                            (sum, ch) =>
                              sum + (ch.id === activeChapterId ? wordCount : ch.wordCount),
                            0
                          )
                          .toLocaleString()}{' '}
                        words
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {chapters.length} chapter{chapters.length === 1 ? '' : 's'} ·{' '}
                        {research.length} research file{research.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Writing/Content Area */}
        <motion.div
          className="min-w-0 flex-1 overflow-y-auto"
          initial={{ opacity: 0, y: rise }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1, ease }}
        >
          <div className="mx-auto w-full max-w-4xl px-6 pb-32">
            {/* Bare writing surface — identical in focus and non-focus mode.
                No card, border, shadow, glow or texture: just the page, so the
                writing never feels like it moved to a different place. */}
            <div className="relative">
              <motion.div
                className="relative"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25, delay: 0.15, ease }}
              >
                {/* Content based on view mode */}
                <StoryEditorWrapper className="min-h-[80vh]">
                  <div className="py-4">
                    {viewMode === 'write' && (
                      <>
                        {/* Chapter header — same centered column width as the
                            writing surface below, editable inline. Title and an
                            optional sub-header (section) both persist and the
                            title reflects in the sidebar list. */}
                        {activeChapter && (
                          <div className="group mx-auto mb-2 max-w-[80ch] px-6 sm:px-8">
                            <input
                              value={titleDraft}
                              onChange={(e) => setTitleDraft(e.target.value)}
                              onBlur={commitTitle}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  e.currentTarget.blur();
                                } else if (e.key === 'Escape') {
                                  setTitleDraft(activeChapter.title);
                                  e.currentTarget.blur();
                                }
                              }}
                              aria-label="Chapter title"
                              placeholder="Chapter 1"
                              className="w-full rounded-md bg-transparent text-center text-4xl font-bold text-foreground/80 outline-none transition-colors placeholder:text-muted-foreground/50 focus:bg-secondary/30"
                            />

                            {subtitleOpen ? (
                              <input
                                value={subtitleDraft}
                                onChange={(e) => setSubtitleDraft(e.target.value)}
                                onBlur={commitSubtitle}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.currentTarget.blur();
                                  } else if (e.key === 'Escape') {
                                    setSubtitleDraft(activeChapter.subtitle ?? '');
                                    if (!activeChapter.subtitle) setSubtitleOpen(false);
                                    e.currentTarget.blur();
                                  }
                                }}
                                autoFocus={!subtitleDraft}
                                aria-label="Chapter sub-header"
                                placeholder="Section sub-header"
                                className="mt-1 w-full rounded-md bg-transparent text-center text-xl font-medium text-muted-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:bg-secondary/30"
                              />
                            ) : (
                              <div className="mt-1 text-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => setSubtitleOpen(true)}
                                  className="inline-flex items-center gap-1 text-xs text-muted-foreground/60 transition-colors hover:text-muted-foreground"
                                >
                                  <Plus className="h-3 w-3" />
                                  Add sub-header
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {/* Keyed by chapter so the editor remounts and loads
                            that chapter's content when the active chapter
                            changes (a freshly added chapter starts empty). */}
                        <RichTextEditor
                          key={`${activeChapterId || 'project'}-${editorReloadKey}`}
                          ref={editorRef}
                          projectId={projectId}
                          chapterId={activeChapterId}
                          content={activeChapter?.content || ''}
                          enableAutoSave={true}
                          onWordCountChange={setWordCount}
                          onSaved={() =>
                            queryClient.invalidateQueries({ queryKey: ['chapters', projectId] })
                          }
                          placeholder="Begin writing here..."
                          className="prose-writer"
                        />
                      </>
                    )}

                    {viewMode === 'bible' && (
                      <div className="space-y-6">
                        <div>
                          <h2 className="mb-2 text-3xl font-bold">Story Bible</h2>
                          <p className="text-muted-foreground">
                            Build your world, characters, and lore
                          </p>
                        </div>
                        <div className="rounded-xl border border-dashed border-border/60 p-10 text-center">
                          <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">
                            The story bible isn&apos;t available yet.
                          </p>
                        </div>
                      </div>
                    )}

                    {viewMode === 'research' && (
                      <div className="space-y-6">
                        <div>
                          <h2 className="mb-2 text-3xl font-bold">Research &amp; Notes</h2>
                          <p className="text-muted-foreground">Organize your reference materials</p>
                        </div>
                        {researchLoading ? (
                          <p className="text-sm text-muted-foreground">Loading research…</p>
                        ) : research.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-border/60 p-10 text-center">
                            <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">No research files yet.</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {research.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-xl border border-border/50 bg-card/30 p-4 transition-colors hover:bg-card/50"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex min-w-0 items-center gap-3">
                                    {item.fileType === 'link' ? (
                                      <Globe className="h-5 w-5 shrink-0 text-primary" />
                                    ) : (
                                      <FileText className="h-5 w-5 shrink-0 text-primary" />
                                    )}
                                    <span className="truncate font-medium">{item.title}</span>
                                  </div>
                                  <span className="shrink-0 text-xs capitalize text-muted-foreground">
                                    {item.fileType}
                                  </span>
                                </div>
                                {item.description && (
                                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </StoryEditorWrapper>
              </motion.div>
            </div>

            {/* Floating word count — a quiet aid, shown only in focus mode where
                the sidebar (which already shows this) is hidden. In normal mode
                the sidebar footer carries the count, so this stays out of the way. */}
            <AnimatePresence>
              {viewMode === 'write' && wordCount > 0 && isFocusMode && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease }}
                  className="pointer-events-none fixed bottom-6 z-30 select-none"
                  style={{ right: showAIChat ? '404px' : '32px' }}
                >
                  <span className="text-xs tabular-nums text-muted-foreground/60">
                    {wordCount.toLocaleString()} words
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quiet exit hint. Focus mode hides all chrome, so the writer
                needs to know how to get out — low-contrast and easy to ignore,
                not a pulsing badge demanding attention. */}
            {isFocusMode && (
              <div className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 select-none text-xs text-muted-foreground/60">
                Press{' '}
                <kbd className="rounded border border-border/60 bg-secondary/40 px-1.5 py-0.5 font-sans">
                  Esc
                </kbd>{' '}
                to exit focus mode
              </div>
            )}
          </div>
        </motion.div>

        {/* Right Sidebar - AI Chat.
            We animate the wrapper's WIDTH (and clip a fixed-width child inside)
            rather than translating it in. The panel pushes the writing column,
            so an x-transform would reserve the full slot instantly (one jump)
            while sliding over it (a second) — animating width lets the column
            shrink smoothly in step with the panel, with no layout jerk. */}
        <AnimatePresence initial={false}>
          {showAIChat && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: chatWidth }}
              exit={{ width: 0 }}
              transition={reduceMotion ? { duration: 0 } : panelTransition}
              className="z-30 shrink-0 overflow-hidden"
            >
              <div style={{ width: chatWidth }} className="h-full">
                <AIChat width={chatWidth} onWidthChange={setChatWidth} projectId={projectId} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ImportDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        mode="chapter"
        projectId={projectId}
        startOrder={chapters.length + 1}
        onImported={() => {
          setExpandedSections((prev) => new Set(prev).add('chapters'));
          setViewMode('write');
        }}
      />

      {/* Import a file into the current chapter, replacing its content */}
      <ImportDialog
        open={showReplaceDialog}
        onOpenChange={setShowReplaceDialog}
        mode="replace"
        projectId={projectId}
        onReplace={replaceActiveChapterContent}
      />
    </div>
  );
}
