import { useState, Fragment } from 'react';
import hljs from 'highlight.js/lib/common';
import 'highlight.js/styles/github-dark.css';
import { Copy, Check } from 'lucide-react';

const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  let highlightedHtml = '';
  let resolvedLang = language || 'text';

  try {
    if (language && hljs.getLanguage(language)) {
      highlightedHtml = hljs.highlight(code, { language }).value;
    } else {
      const auto = hljs.highlightAuto(code);
      highlightedHtml = auto.value;
      resolvedLang = auto.language || 'code';
    }
  } catch (_err) {
    highlightedHtml = '';
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (_err) {
      // ignore clipboard errors in restricted environments
    }
  };

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span>{resolvedLang}</span>
        <button type="button" className="md-code-copy" onClick={handleCopy}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="md-code-pre">
        {highlightedHtml ? (
          <code
            className={`hljs language-${resolvedLang}`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </div>
  );
};

const renderInline = (text, keyPrefix = 'in') => {
  if (!text) return null;
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}_${idx}`;

    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={key} className="md-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="md-link"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
};

const renderMarkdownBlocks = (markdown = '', keyPrefix = 'blk') => {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const Tag = `h${Math.min(4, level + 1)}`;
      elements.push(
        <Tag key={`${keyPrefix}_h_${i}`} className="md-heading">
          {renderInline(headingMatch[2], `${keyPrefix}_h_${i}`)}
        </Tag>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      elements.push(
        <blockquote key={`${keyPrefix}_q_${i}`} className="md-blockquote">
          {renderInline(quoteLines.join(' '), `${keyPrefix}_q_${i}`)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul key={`${keyPrefix}_ul_${i}`} className="md-list">
          {items.map((item, idx) => (
            <li key={`${keyPrefix}_uli_${i}_${idx}`}>
              {renderInline(item, `${keyPrefix}_uli_${i}_${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol key={`${keyPrefix}_ol_${i}`} className="md-list">
          {items.map((item, idx) => (
            <li key={`${keyPrefix}_oli_${i}_${idx}`}>
              {renderInline(item, `${keyPrefix}_oli_${i}_${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('> ') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    elements.push(
      <p key={`${keyPrefix}_p_${i}`} className="md-paragraph">
        {renderInline(paraLines.join(' '), `${keyPrefix}_p_${i}`)}
      </p>
    );
  }

  return elements;
};

export const MarkdownRenderer = ({ content = '' }) => {
  const segments = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: content.slice(lastIndex, match.index),
      });
    }
    segments.push({
      type: 'code',
      language: match[1] || '',
      value: match[2].replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({
      type: 'text',
      value: content.slice(lastIndex),
    });
  }

  return (
    <div className="md-root">
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlock key={`code_${idx}`} language={seg.language} code={seg.value} />
        ) : (
          <Fragment key={`txt_${idx}`}>{renderMarkdownBlocks(seg.value, `seg_${idx}`)}</Fragment>
        )
      )}
    </div>
  );
};
