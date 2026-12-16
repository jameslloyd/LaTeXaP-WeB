import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import {
  parseGithubMarkdown,
  type MarkdownBlock,
  type MarkdownInline,
  type MarkdownResolveContext,
} from '../../services/githubMarkdown';

export interface MarkdownViewProps {
  markdown: string;
  context: MarkdownResolveContext;
  className?: string;
}

const CodeBlockView: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="md-code-block">
      <div className="md-code-block__header">
        <span className="md-code-block__lang">{language || 'text'}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm md-code-block__copy"
          onClick={() => void handleCopy()}
          aria-label="Copy code block"
        >
          {copied ? (
            <>
              <Check size={12} aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy size={12} aria-hidden="true" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="md-code-block__pre">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function scrollToAnchor(hashHref: string): void {
  const targetId = hashHref.replace(/^#/, '');
  if (!targetId) return;
  const target = document.getElementById(targetId);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function extractSingleImage(children: MarkdownInline[]): Extract<MarkdownInline, { type: 'image' }> | null {
  const significant = children.filter((c) => !(c.type === 'text' && !c.value.trim()));
  if (significant.length === 1 && significant[0].type === 'image') {
    return significant[0];
  }
  return null;
}

function renderInlines(inlines: MarkdownInline[], keyPrefix: string): React.ReactNode[] {
  return inlines.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <React.Fragment key={key}>{node.value}</React.Fragment>;
      case 'code':
        return (
          <code key={key} className="md-inline-code">
            {node.value}
          </code>
        );
      case 'strong':
        return <strong key={key}>{renderInlines(node.children, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInlines(node.children, key)}</em>;
      case 'del':
        return <del key={key}>{renderInlines(node.children, key)}</del>;
      case 'sub':
        return <sub key={key}>{renderInlines(node.children, key)}</sub>;
      case 'sup':
        return <sup key={key}>{renderInlines(node.children, key)}</sup>;
      case 'br':
        return <br key={key} />;
      case 'image':
        return (
          <img
            key={key}
            src={node.src}
            alt={node.alt}
            loading="lazy"
            width={node.width}
            className={node.isBadge ? 'md-badge-img' : 'md-content-img'}
          />
        );
      case 'link': {
        if (!node.external) {
          return (
            <a
              key={key}
              href={node.href}
              className="md-link"
              onClick={(e) => {
                e.preventDefault();
                scrollToAnchor(node.href);
              }}
            >
              {renderInlines(node.children, key)}
            </a>
          );
        }
        const onlyImage = extractSingleImage(node.children);
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className={onlyImage ? 'md-badge-link' : 'md-link'}
          >
            {onlyImage ? (
              <img
                src={onlyImage.src}
                alt={onlyImage.alt}
                loading="lazy"
                width={onlyImage.width}
                className={onlyImage.isBadge ? 'md-badge-img' : 'md-content-img'}
              />
            ) : (
              <>
                {renderInlines(node.children, key)}
                <ExternalLink size={11} className="md-link__ext" aria-hidden="true" />
              </>
            )}
          </a>
        );
      }
      default:
        return null;
    }
  });
}

function isBadgeOnlyParagraph(inlines: MarkdownInline[]): boolean {
  let hasBadge = false;
  for (const node of inlines) {
    if (node.type === 'text' && !node.value.trim()) continue;
    if (node.type === 'image' && node.isBadge) {
      hasBadge = true;
      continue;
    }
    if (node.type === 'link') {
      const onlyImg = extractSingleImage(node.children);
      if (onlyImg && onlyImg.isBadge) {
        hasBadge = true;
        continue;
      }
    }
    return false;
  }
  return hasBadge;
}

function renderBlocks(blocks: MarkdownBlock[], keyPrefix: string): React.ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (block.type) {
      case 'anchor':
        return <span key={key} id={block.id} className="md-anchor-target" aria-hidden="true" />;
      case 'hr':
        return <hr key={key} className="md-hr" />;
      case 'heading': {
        const content = renderInlines(block.inlines, key);
        const cls = `md-heading md-h${block.level}${block.align === 'center' ? ' is-centered' : ''}`;
        switch (block.level) {
          case 1:
            return (
              <h1 key={key} id={block.id} className={cls}>
                {content}
              </h1>
            );
          case 2:
            return (
              <h2 key={key} id={block.id} className={cls}>
                {content}
              </h2>
            );
          case 3:
            return (
              <h3 key={key} id={block.id} className={cls}>
                {content}
              </h3>
            );
          case 4:
            return (
              <h4 key={key} id={block.id} className={cls}>
                {content}
              </h4>
            );
          case 5:
            return (
              <h5 key={key} id={block.id} className={cls}>
                {content}
              </h5>
            );
          default:
            return (
              <h6 key={key} id={block.id} className={cls}>
                {content}
              </h6>
            );
        }
      }
      case 'paragraph': {
        const badgeRow = isBadgeOnlyParagraph(block.inlines);
        const cls = [
          'md-p',
          block.align === 'center' ? 'is-centered' : '',
          badgeRow ? 'md-badge-row' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <p key={key} className={cls}>
            {renderInlines(block.inlines, key)}
          </p>
        );
      }
      case 'code':
        return <CodeBlockView key={key} language={block.language} code={block.code} />;
      case 'blockquote':
        return (
          <blockquote key={key} className="md-blockquote">
            {renderBlocks(block.blocks, key)}
          </blockquote>
        );
      case 'list': {
        const children = block.items.map((item, itemIdx) => (
          <li key={`${key}-li-${itemIdx}`} className="md-list-item">
            {renderBlocks(item.blocks, `${key}-li-${itemIdx}`)}
          </li>
        ));
        if (block.ordered) {
          return (
            <ol key={key} start={block.start !== 1 ? block.start : undefined} className="md-list md-ol">
              {children}
            </ol>
          );
        }
        return (
          <ul key={key} className="md-list md-ul">
            {children}
          </ul>
        );
      }
      case 'table':
        return (
          <div key={key} className="md-table-wrap">
            <table className="md-table">
              <thead>
                <tr>
                  {block.headers.map((cell, ci) => (
                    <th key={`${key}-th-${ci}`} style={{ textAlign: block.alignments[ci] ?? undefined }}>
                      {renderInlines(cell, `${key}-th-${ci}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr key={`${key}-tr-${ri}`}>
                    {row.map((cell, ci) => (
                      <td key={`${key}-td-${ri}-${ci}`} style={{ textAlign: block.alignments[ci] ?? undefined }}>
                        {renderInlines(cell, `${key}-td-${ri}-${ci}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return null;
    }
  });
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({ markdown, context, className }) => {
  const blocks = useMemo(() => parseGithubMarkdown(markdown, context), [markdown, context]);

  return <div className={className ? `md-body ${className}` : 'md-body'}>{renderBlocks(blocks, 'md')}</div>;
};
