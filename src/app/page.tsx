import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { prisma } from '@/lib/db';
import {
  FileText,
  ListChecks,
  ClipboardList,
  ShieldAlert,
  FolderKanban,
  ArrowRight,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

async function getCounts() {
  const [projects, documents, requirements, testCases, risks] = await Promise.all([
    prisma.project.count(),
    prisma.document.count(),
    prisma.requirement.count(),
    prisma.testCase.count(),
    prisma.riskItem.count(),
  ]);
  return { projects, documents, requirements, testCases, risks };
}

export default async function Home() {
  const counts = await getCounts();

  const tiles = [
    { label: 'Projects', value: counts.projects, href: '/projects', icon: FolderKanban },
    { label: 'Documents', value: counts.documents, href: '/documents', icon: FileText },
    { label: 'Requirements', value: counts.requirements, href: '/requirements', icon: ListChecks },
    { label: 'Test Cases', value: counts.testCases, href: '/test-cases', icon: ClipboardList },
    { label: 'Risks', value: counts.risks, href: '/risks', icon: ShieldAlert },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Welcome</h1>
          <p className="text-sm text-muted-foreground">
            A local-first QA intelligence workspace. Upload specs, generate test cases, analyze
            coverage and risk — all powered by a local Ollama model.
          </p>
        </div>
        <Badge variant="outline" className="gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          100% local · zero cost
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href}>
            <Card className="transition-colors hover:border-primary">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2">
                  <t.icon className="h-4 w-4" />
                  {t.label}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-semibold">{t.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Get started</CardTitle>
            <CardDescription>
              Create a project, upload a requirements document, and let the local model do the rest.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href="/projects">
              <Button variant="outline" className="w-full justify-between">
                1. Create a project <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/documents">
              <Button variant="outline" className="w-full justify-between">
                2. Upload requirements (PDF / DOCX / TXT) <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/requirements">
              <Button variant="outline" className="w-full justify-between">
                3. Extract and analyze requirements <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/test-cases">
              <Button variant="outline" className="w-full justify-between">
                4. Generate scenarios and test cases <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/reports">
              <Button variant="outline" className="w-full justify-between">
                5. Review coverage, risk and export reports <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Why local?</CardTitle>
            <CardDescription>
              Your specs and test artifacts never leave this machine.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>• No paid APIs, no cloud AI calls, no usage billing.</p>
            <p>• Documents stay on disk; requirements stay in SQLite.</p>
            <p>• All AI requests go only to the Ollama endpoint configured in Settings.</p>
            <p>• Switch models at any time from the Settings page.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
