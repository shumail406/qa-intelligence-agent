import { DocumentsView } from './documents-view';

export const dynamic = 'force-dynamic';

export default function DocumentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-sm text-muted-foreground">
          Upload PDF, DOCX, Markdown or plain-text requirements. Files are stored on disk and the
          extracted text is saved in the local database.
        </p>
      </div>
      <DocumentsView />
    </div>
  );
}
