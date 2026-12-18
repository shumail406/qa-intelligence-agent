'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { workspacePath } from '@/lib/workspaces/active';
import { workspaceFetch } from '@/lib/workspaces/client';

type Project = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { documents: number; requirements: number; testCases: number };
};

export function ProjectsView({ workspaceSlug }: { workspaceSlug: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await workspaceFetch('/api/projects', { cache: 'no-store' });
      const data = await r.json();
      setProjects(data.projects ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      await workspaceFetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      });
      setName('');
      setDescription('');
      await load();
    } finally {
      setCreating(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this project? Its documents and generated artifacts will be removed.')) return;
    await workspaceFetch(`/api/projects/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : projects.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No projects yet. Create one to get started.
            </CardContent>
          </Card>
        ) : (
          projects.map((p) => (
            <Card key={p.id} className="transition-colors hover:border-primary">
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">
                    <Link
                      href={workspacePath(workspaceSlug, `/projects/${p.id}`)}
                      className="hover:underline"
                    >
                      {p.name}
                    </Link>
                  </CardTitle>
                  {p.description ? (
                    <CardDescription>{p.description}</CardDescription>
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(p.id)}
                  aria-label="Delete project"
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 text-xs">
                <Badge variant="outline">{p._count.documents} documents</Badge>
                <Badge variant="outline">{p._count.requirements} requirements</Badge>
                <Badge variant="outline">{p._count.testCases} test cases</Badge>
                <span className="ml-auto text-muted-foreground">
                  updated {new Date(p.updatedAt).toLocaleDateString()}
                </span>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New project</CardTitle>
          <CardDescription>Give it a short name and optional description.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Checkout v2"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">Description</Label>
            <Textarea
              id="desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of the feature or release"
            />
          </div>
          <Button onClick={create} disabled={!name.trim() || creating} className="w-full">
            {creating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Create project
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
