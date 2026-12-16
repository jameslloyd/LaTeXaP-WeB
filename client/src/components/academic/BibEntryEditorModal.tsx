import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FileCode2, Trash2, Wand2, X } from 'lucide-react';
import type { BibEntry } from '@shared/types';
import {
  buildBibEntry,
  SUPPORTED_BIB_ENTRY_TYPES,
  uniqueCitationKey,
} from '../../services/bibliographyParser';
import { AcademicSanitizer } from '../../services/academicToolsGenerator';

export interface BibEntryEditorModalProps {
  open: boolean;
  editingEntry: BibEntry | null;
  existingKeys: string[];
  onClose: () => void;
  onSaveEntry: (entry: BibEntry, originalKey: string | null) => void;
  onDeleteEntry: (key: string) => void;
  onOpenRawBib: () => void;
}

export const BibEntryEditorModal: React.FC<BibEntryEditorModalProps> = ({
  open,
  editingEntry,
  existingKeys,
  onClose,
  onSaveEntry,
  onDeleteEntry,
  onOpenRawBib,
}) => {
  const [entryType, setEntryType] = useState<string>('article');
  const [citeKey, setCiteKey] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [author, setAuthor] = useState<string>('');
  const [year, setYear] = useState<string>(String(new Date().getFullYear()));
  const [venue, setVenue] = useState<string>('');
  const [doi, setDoi] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const originalKey = editingEntry?.citeKey ?? null;

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      const lowerType = editingEntry.entryType.toLowerCase();
      setEntryType(
        (SUPPORTED_BIB_ENTRY_TYPES as readonly string[]).includes(lowerType) ? lowerType : 'article'
      );
      setCiteKey(editingEntry.citeKey);
      setTitle(editingEntry.title === editingEntry.citeKey ? '' : editingEntry.title);
      setAuthor(editingEntry.authors.join(' and '));
      setYear(editingEntry.year || '');
      setVenue(editingEntry.venue || editingEntry.publisher || '');
      setDoi(editingEntry.doi || editingEntry.url || '');
    } else {
      setEntryType('article');
      setCiteKey('');
      setTitle('');
      setAuthor('');
      setYear(String(new Date().getFullYear()));
      setVenue('');
      setDoi('');
    }
    setValidationError(null);
    requestAnimationFrame(() => titleInputRef.current?.focus());
  }, [editingEntry, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const suggestedKey = useMemo(() => {
    const firstAuthor = author.split(/\s+and\s+/i)[0]?.trim() || '';
    const surname =
      (firstAuthor.includes(',')
        ? firstAuthor.split(',')[0]
        : firstAuthor.split(/\s+/).slice(-1)[0])?.toLowerCase() || 'author';
    const cleanYear = year.trim() || String(new Date().getFullYear());
    const firstTitleWord =
      title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .find((w) => w.length >= 4) || 'paper';
    const base = AcademicSanitizer.sanitizeIdentifier(
      `${surname}${cleanYear}${firstTitleWord}`,
      `ref${cleanYear}`
    );
    const otherKeys = new Set(existingKeys.filter((k) => k !== originalKey));
    return uniqueCitationKey(base, otherKeys);
  }, [author, existingKeys, originalKey, title, year]);

  const previewEntry = useMemo(
    () =>
      buildBibEntry({
        citeKey: citeKey.trim() || suggestedKey,
        entryType,
        title: title.trim() || 'Untitled',
        author,
        year,
        venue,
        doi,
      }),
    [author, citeKey, doi, entryType, suggestedKey, title, venue, year]
  );

  const venueLabel =
    entryType === 'inproceedings'
      ? 'Conference / Booktitle'
      : entryType === 'book' || entryType === 'incollection'
        ? 'Publisher / Booktitle'
        : entryType === 'phdthesis' || entryType === 'mastersthesis'
          ? 'School / Institution'
          : entryType === 'techreport'
            ? 'Institution'
            : 'Journal / Venue';

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setValidationError('Please enter a title for this bibliography entry.');
      titleInputRef.current?.focus();
      return;
    }
    const resolvedKey = citeKey.trim() || suggestedKey;
    const built = buildBibEntry({
      citeKey: resolvedKey,
      entryType,
      title: title.trim(),
      author,
      year,
      venue,
      doi,
    });
    onSaveEntry(built, originalKey);
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bib-editor-modal-title"
        className="modal-dialog"
        style={{ maxWidth: 560 }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={17} color="var(--accent-text)" aria-hidden="true" />
            <h2 id="bib-editor-modal-title" className="modal-title">
              {originalKey ? 'Edit Bibliography Entry' : 'Add Bibliography Entry'}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            aria-label="Close bibliography entry editor"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr auto', gap: 8, alignItems: 'end' }}>
              <div>
                <label htmlFor="bib-entry-type" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                  Entry Type
                </label>
                <select
                  id="bib-entry-type"
                  className="select"
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value)}
                >
                  {SUPPORTED_BIB_ENTRY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      @{t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bib-cite-key" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                  Citation Key
                </label>
                <input
                  id="bib-cite-key"
                  type="text"
                  className="input"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder={suggestedKey}
                  value={citeKey}
                  onChange={(e) => setCiteKey(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn"
                style={{ height: 34 }}
                title="Generate a unique citation key from author, year, and title"
                onClick={() => setCiteKey(suggestedKey)}
              >
                <Wand2 size={13} aria-hidden="true" />
                Auto Key
              </button>
            </div>

            <div>
              <label htmlFor="bib-entry-title" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                Title *
              </label>
              <input
                ref={titleInputRef}
                id="bib-entry-title"
                type="text"
                className="input"
                placeholder="Paper, book, or resource title"
                value={title}
                aria-invalid={Boolean(validationError)}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setValidationError(null);
                }}
              />
            </div>

            <div>
              <label htmlFor="bib-entry-author" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                Author(s)
              </label>
              <input
                id="bib-entry-author"
                type="text"
                className="input"
                placeholder="Jane Doe and John Smith"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 8 }}>
              <div>
                <label htmlFor="bib-entry-venue" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                  {venueLabel}
                </label>
                <input
                  id="bib-entry-venue"
                  type="text"
                  className="input"
                  placeholder="Journal, conference, or publisher"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="bib-entry-year" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                  Year
                </label>
                <input
                  id="bib-entry-year"
                  type="text"
                  className="input"
                  placeholder="2026"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="bib-entry-doi" style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
                DOI / URL (optional)
              </label>
              <input
                id="bib-entry-doi"
                type="text"
                className="input"
                placeholder="10.1145/... or https://..."
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span className="sidebar-section-heading" style={{ margin: 0 }}>
                  Generated BibTeX Preview
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onClose();
                    onOpenRawBib();
                  }}
                >
                  <FileCode2 size={12} aria-hidden="true" />
                  Open Raw .bib in Editor
                </button>
              </div>
              <pre className="code-preview" style={{ margin: 0, maxHeight: 120 }}>
                {previewEntry.rawBibTeX}
              </pre>
            </div>

            {validationError && (
              <div role="alert" className="field-error">
                {validationError}
              </div>
            )}
          </div>

          <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
            <div>
              {originalKey && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    onDeleteEntry(originalKey);
                    onClose();
                  }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Delete Entry
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {originalKey ? 'Save Changes' : 'Add Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
