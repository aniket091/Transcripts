'use client';

import type { AttachmentDTO } from '@/lib/types';
import { Download, File } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatSize } from './media';


const PREVIEW_BYTES = 64 * 1024;
const COLLAPSED_LINES = 12;

export function TextFile({ attachment }: { attachment: AttachmentDTO }) {
  const [text, setText] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(attachment.url, { headers: { Range: `bytes=0-${PREVIEW_BYTES - 1}` }, signal: controller.signal })
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((buffer) => setText(new TextDecoder('utf-8').decode(buffer)))
      .catch(() => setText(null));
    return () => controller.abort();
  }, [attachment.url]);

  const lines = text?.replace(/\r\n/g, '\n').split('\n') ?? [];
  const truncated = (attachment.size ?? 0) > PREVIEW_BYTES;
  const shown = expanded ? lines : lines.slice(0, COLLAPSED_LINES);
  const language = attachment.name.split('.').pop()?.toLowerCase() ?? '';

  return (
    <div className="text-file">
      {text !== null && (
        <pre className="text-file-preview">
          <code data-lang={language}>
            {shown.join('\n')}
            {expanded && truncated ? '\n…' : ''}
          </code>
        </pre>
      )}
      <div className="text-file-bar">
        <File size={20} />
        <a className="file-name" href={attachment.url} download={attachment.name}>
          {attachment.name}
        </a>
        <span className="file-size">{formatSize(attachment.size)}</span>
        {lines.length > COLLAPSED_LINES && (
          <button type="button" className="text-button" onClick={() => setExpanded((open) => !open)}>
            {expanded ? 'Collapse' : `Expand (${lines.length} lines${truncated ? '+' : ''})`}
          </button>
        )}
        <a className="icon-button" href={attachment.url} download={attachment.name} aria-label="Download">
          <Download size={18} />
        </a>
      </div>
    </div>
  );
}
