'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileUp, Loader2, Trash2, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { formatBytes } from '@/lib/utils';
import { workspacePath } from '@/lib/workspaces/active';
import { workspaceFetch } from '@/lib/workspaces/client';

type Project = { id: string; name: string };
type DocumentRow = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  project: { id: string; name: string } | null;
  _count: { requirements: number };
};

export function DocumentsView({ workspaceSlug }: { workspaceSlug: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string>('');
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pr, dr] = await Promise.all([
        workspaceFetch('/api/projects', { cache: 'no-store' }).then((r) => r.json()),
        workspaceFetch('/api/documents', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      setProjects(pr.projects ?? []);
      setDocuments(dr.documents ?? []);
      if (!projectId && pr.projects?.[0]) setProjectId(pr.projects[0].id);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const onDrop = useCallback(
    async (files: File[]) => {
      if (!projectId) {
        setError('Choose a project first.');
        return;
      }
      setError(null);
      setUploading(true);
      try {
        for (const file of files) {
          const form = new FormData();
          form.append('projectId', projectId);
          form.append('file', file);
          const res = await workspaceFetch('/api/documents', { method: 'POST', body: form });
          if (!res.ok) {
            const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
            setError(err.error ?? `Upload failed: ${res.status}`);
            break;
          }
        }
        await load();
      } finally {
        setUploading(false);
      }
    },
    [projectId, load],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
      'text/markdown': ['.md', '.markdown'],
    },
    disabled: uploading || !projectId,
  });

  const remove = async (id: string) => {
    if (!confirm('Delete this document? The file and its extracted text will be removed.')) return;
    await workspaceFetch(`/api/documents/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Upload</CardTitle>
          <CardDescription>
            Drag &amp; drop one or more files. Supported: PDF, DOCX, MD, TXT. Max 25 MB per file.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[320px_1fr]">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={projects.length === 0 ? 'Create a project first' : 'Choose a project'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {projects.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  <Link href={workspacePath(workspaceSlug, '/projects')} className="underline">
                    Create a project
                  </Link>{' '}
                  before uploading.
                </p>
              )}
            </div>

            <div
              {...getRootProps()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed p-8 text-center transition-colors ${
                isDragActive
                  ? 'border-primary bg-primary/5'
                  : 'border-input hover:border-primary/50'
              } ${!projectId ? 'opacity-60' : ''}`}
            >
              <input {...getInputProps()} />
              {uploading ? (
                <Loader2 className="mb-2 h-6 w-6 animate-spin text-primary" />
              ) : (
                <FileUp className="mb-2 h-6 w-6 text-muted-foreground" />
              )}
              <p className="text-sm font-medium">
                {uploading ? 'Uploading & extracting…' : 'Drop files here or click to select'}
              </p>
              <p className="text-xs text-muted-foreground">PDF, DOCX, MD, TXT</p>
            </div>
          </div>
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All documents</CardTitle>
          <CardDescription>
            {loading ? 'Loading…' : `${documents.length} document${documents.length === 1 ? '' : 's'} on disk.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No documents yet.
            </p>
          ) : (
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">File</th>
                    <th className="px-3 py-2">Project</th>
                    <th className="px-3 py-2">Size</th>
                    <th className="px-3 py-2">Requirements</th>
                    <th className="px-3 py-2">Uploaded</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((d) => (
                    <tr key={d.id} className="border-t">
                      <td className="px-3 py-2">
                        <Link
                          href={workspacePath(workspaceSlug, `/documents/${d.id}`)}
                          className="flex items-center gap-2 font-medium hover:underline"
                        >
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          {d.fileName}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {d.project?.name ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {formatBytes(d.sizeBytes)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{d._count.requirements}</Badge>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(d.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(d.id)}
                          aria-label="Delete document"
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
