"use client";

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mt-3 mb-1.5 text-[17px] font-bold tracking-[-0.02em] text-ink first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-3 mb-1.5 text-[15px] font-bold tracking-[-0.015em] text-ink first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3 mb-1 text-[13.5px] font-bold tracking-[-0.01em] text-ink first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-2.5 mb-1 text-[13px] font-semibold text-ink first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="my-2 text-[13px] leading-6 text-ink-secondary first:mt-0 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-[13px] leading-6 text-ink-secondary marker:text-primary">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-[13px] leading-6 text-ink-secondary marker:font-semibold marker:text-primary">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-bold text-ink">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-ink-muted">{children}</em>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="font-semibold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 rounded-r-lg border-l-2 border-primary/40 bg-primary-soft/40 py-1.5 pl-3 pr-2 text-[12.5px] leading-5 text-ink-muted [&_p]:my-0 [&_p]:text-[12.5px] [&_p]:leading-5">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-line" />,
  pre: ({ children }) => (
    <pre className="scrollbar-thin my-3 overflow-x-auto rounded-xl border border-line bg-surface-subtle p-3 text-[11.5px] leading-5 text-ink [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-[11.5px]">
      {children}
    </pre>
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className && /language-/.test(className));

    return (
      <code
        className={cn(
          "clinical-value rounded-md border border-line/70 bg-surface-muted px-1.5 py-0.5 text-[11.5px] font-medium text-ink",
          isBlock && "border-0 bg-transparent px-0 py-0",
          className,
        )}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="scrollbar-thin my-3 overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[420px] border-collapse text-left text-[12px]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-surface-subtle text-[10px] uppercase tracking-[0.08em] text-ink-muted">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-line/70 bg-white">{children}</tbody>
  ),
  tr: ({ children }) => <tr className="align-top">{children}</tr>,
  th: ({ children }) => (
    <th scope="col" className="whitespace-nowrap px-3 py-2 font-bold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 leading-5 text-ink-secondary">{children}</td>
  ),
};

export function MarkdownMessage({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 break-words", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
