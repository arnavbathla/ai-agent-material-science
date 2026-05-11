'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function SimpleMarkdown({ source }: { source: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
        table: ({ node: _node, ...props }) => (
          <table className="w-full table-auto border-collapse" {...props} />
        ),
        code: ({ node: _node, inline, className, children, ...props }: any) =>
          inline ? (
            <code
              className="rounded bg-bg-panelAlt px-1 py-0.5 font-mono text-2xs text-fg-dim"
              {...props}
            >
              {children}
            </code>
          ) : (
            <pre className="overflow-x-auto rounded-md border border-line bg-bg-panelAlt p-2 font-mono text-2xs text-fg-dim">
              <code className={className} {...props}>
                {children}
              </code>
            </pre>
          ),
      }}
    >
      {source}
    </ReactMarkdown>
  );
}
