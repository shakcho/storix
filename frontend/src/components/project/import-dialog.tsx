'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UploadCloud, FileText, Loader2, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { useParseImport, useImportProject, useImportChapters } from '@/hooks/use-import';
import { ParsedChapter } from '@/lib/api';

type ImportMode = 'project' | 'chapter' | 'replace';
type Step = 'select' | 'parsing' | 'preview' | 'importing';

interface EditableChapter extends ParsedChapter {
  include: boolean;
}

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ImportMode;
  /** Required in 'chapter' mode — the project to append chapters to. */
  projectId?: string;
  /** First order value to assign in 'chapter' mode (e.g. existing chapter count + 1). */
  startOrder?: number;
  /** 'replace' mode only — replace the current chapter's content with the imported HTML. */
  onReplace?: (html: string) => Promise<void> | void;
  /** Called after a successful import; receives the project id in 'project' mode. */
  onImported?: (projectId?: string) => void;
}

function excerpt(html: string, max = 180): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function ImportDialog({
  open,
  onOpenChange,
  mode,
  projectId,
  startOrder = 1,
  onReplace,
  onImported,
}: ImportDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('select');
  const [dragActive, setDragActive] = useState(false);
  const [projectTitle, setProjectTitle] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [chapters, setChapters] = useState<EditableChapter[]>([]);

  const parseImport = useParseImport();
  const importProject = useImportProject();
  const importChapters = useImportChapters(projectId || '');

  const reset = () => {
    setStep('select');
    setDragActive(false);
    setProjectTitle('');
    setWarnings([]);
    setChapters([]);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && (step === 'parsing' || step === 'importing')) return; // don't close mid-flight
    if (!next) reset();
    onOpenChange(next);
  };

  const handleFile = async (file: File) => {
    setStep('parsing');
    try {
      // In 'replace' mode the whole file becomes one chapter's content (no splitting).
      const result = await parseImport.mutateAsync({ file, split: mode !== 'replace' });
      setProjectTitle(result.suggestedTitle);
      setWarnings(result.warnings || []);
      setChapters(result.chapters.map((c) => ({ ...c, include: true })));
      setStep('preview');
    } catch (error) {
      setStep('select');
      toast({
        title: 'Could not read file',
        description: error instanceof Error ? error.message : 'Failed to parse the file.',
        variant: 'destructive',
      });
    }
  };

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = ''; // allow re-selecting the same file
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const updateChapter = (index: number, patch: Partial<EditableChapter>) => {
    setChapters((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const selectedChapters = chapters.filter((c) => c.include && c.title.trim());
  const importedHtml = chapters[0]?.content ?? '';
  const canImport =
    mode === 'replace'
      ? importedHtml.trim().length > 0
      : selectedChapters.length > 0 && (mode === 'chapter' || projectTitle.trim().length > 0);

  const handleImport = async () => {
    setStep('importing');
    try {
      if (mode === 'replace') {
        await onReplace?.(importedHtml);
        toast({
          title: 'Chapter updated',
          description: 'This chapter was replaced with the imported content.',
        });
        handleOpenChange(false);
        onImported?.();
        return;
      }
      const payload: ParsedChapter[] = selectedChapters.map((c) => ({
        title: c.title.trim(),
        content: c.content,
      }));
      if (mode === 'project') {
        const project = await importProject.mutateAsync({
          title: projectTitle.trim(),
          chapters: payload,
        });
        toast({
          title: 'Project imported',
          description: `Created “${project.title}” with ${payload.length} chapter${payload.length === 1 ? '' : 's'}.`,
        });
        handleOpenChange(false);
        if (onImported) onImported(project.id);
        else router.push(`/dashboard/project/${project.id}`);
      } else {
        await importChapters.mutateAsync({ chapters: payload, startOrder });
        toast({
          title: 'Chapters imported',
          description: `Added ${payload.length} chapter${payload.length === 1 ? '' : 's'}.`,
        });
        handleOpenChange(false);
        onImported?.();
      }
    } catch (error) {
      setStep('preview');
      toast({
        title: 'Import failed',
        description: error instanceof Error ? error.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === 'project'
              ? 'Import Project'
              : mode === 'replace'
                ? 'Import into chapter'
                : 'Import Chapters'}
          </DialogTitle>
          <DialogDescription>
            Upload a .docx or .pdf file.{' '}
            {mode === 'project'
              ? 'It will be split into chapters for a new project.'
              : mode === 'replace'
                ? 'Its content will replace this chapter.'
                : 'Detected chapters will be added to this project.'}
          </DialogDescription>
        </DialogHeader>

        {(step === 'select' || step === 'parsing') && (
          <div
            className={cn(
              'flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed py-12 text-center transition-colors',
              dragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25',
              step === 'parsing' && 'pointer-events-none opacity-70'
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
          >
            {step === 'parsing' ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Reading and analysing your file…</p>
              </>
            ) : (
              <>
                <UploadCloud className="h-8 w-8 text-muted-foreground" />
                <div className="text-sm text-muted-foreground">Drag &amp; drop a file here, or</div>
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  Choose file
                </Button>
                <p className="text-xs text-muted-foreground">Supports .docx and .pdf (max 50MB)</p>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={onFileInput}
            />
          </div>
        )}

        {(step === 'preview' || step === 'importing') && (
          <div className="space-y-4">
            {mode === 'project' && (
              <div className="space-y-1.5">
                <Label htmlFor="import-project-title">Project title</Label>
                <Input
                  id="import-project-title"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Untitled"
                  disabled={step === 'importing'}
                />
              </div>
            )}

            {mode === 'replace' && (
              <div className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Importing will replace this chapter&apos;s current content. This can&apos;t be
                  undone.
                </span>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="flex gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <ul className="space-y-1">
                  {warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {mode === 'replace' ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Preview</p>
                <div className="max-h-[240px] overflow-y-auto rounded-md border p-3 text-sm text-muted-foreground">
                  {excerpt(importedHtml, 1200) || 'No text content found in the file.'}
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">
                    {chapters.length} chapter{chapters.length === 1 ? '' : 's'} detected
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedChapters.length} selected
                  </p>
                </div>

                <ScrollArea className="h-[280px] rounded-md border">
                  <div className="divide-y">
                    {chapters.map((chapter, index) => (
                      <div key={index} className="flex items-start gap-3 p-3">
                        <Switch
                          checked={chapter.include}
                          onCheckedChange={(checked) => updateChapter(index, { include: checked })}
                          disabled={step === 'importing'}
                          className="mt-1.5"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <Input
                            value={chapter.title}
                            onChange={(e) => updateChapter(index, { title: e.target.value })}
                            disabled={step === 'importing' || !chapter.include}
                            className="h-8"
                          />
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <FileText className="h-3 w-3 shrink-0" />
                            <span className="line-clamp-2">
                              {excerpt(chapter.content) || 'No text content'}
                            </span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </>
            )}
          </div>
        )}

        <DialogFooter>
          {(step === 'preview' || step === 'importing') && (
            <Button variant="outline" onClick={() => reset()} disabled={step === 'importing'}>
              Back
            </Button>
          )}
          <Button onClick={handleImport} disabled={step !== 'preview' || !canImport}>
            {step === 'importing' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === 'project'
              ? 'Create project'
              : mode === 'replace'
                ? 'Replace content'
                : 'Import chapters'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
