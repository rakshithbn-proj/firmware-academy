import { isValidElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { slugify } from "@/lib/text/sections";

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

// Renders untrusted markdown (including model output) safely: react-markdown ignores raw HTML.
// h2/h3 get GitHub-style ids so sections can be linked, bookmarked and resumed.
export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          a: ({ href, children }) =>
            href?.startsWith("/") || href?.startsWith("#") ? (
              <a href={href}>{children}</a>
            ) : (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                {children}
              </a>
            ),
          // Wide code scrolls sideways; tabIndex lets keyboard users focus and scroll it (WCAG 2.1.1).
          pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
          h2: ({ children }) => (
            <h2 id={slugify(textOf(children))} className="scroll-mt-20">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 id={slugify(textOf(children))} className="scroll-mt-20">
              {children}
            </h3>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
