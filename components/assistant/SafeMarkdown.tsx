"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

interface SafeMarkdownProps {
    content: string;
    className?: string;
}

function sanitizeHref(rawHref: string): { safe: boolean; isInternal: boolean; href: string } {
    const trimmed = rawHref.trim();
    if (!trimmed) return { safe: false, isInternal: false, href: "" };

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return { safe: true, isInternal: true, href: trimmed };
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return { safe: true, isInternal: false, href: parsed.toString() };
        }
    } catch {
        return { safe: false, isInternal: false, href: "" };
    }

    return { safe: false, isInternal: false, href: "" };
}

/**
 * Safely tokenizes inline Markdown: `code`, **bold**, *italic*, and [label](url).
 * Never uses dangerouslySetInnerHTML.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
    const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let tokenIndex = 0;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            nodes.push(text.slice(lastIndex, match.index));
        }

        const token = match[0];
        const key = `${keyPrefix}-${tokenIndex++}`;

        if (token.startsWith("`") && token.endsWith("`")) {
            nodes.push(
                <code
                    key={key}
                    className="rounded bg-surface-container-high px-1.5 py-0.5 font-mono text-[11.5px] text-primary break-all"
                >
                    {token.slice(1, -1)}
                </code>,
            );
        } else if (token.startsWith("**") && token.endsWith("**")) {
            nodes.push(
                <strong key={key} className="font-semibold text-on-surface">
                    {token.slice(2, -2)}
                </strong>,
            );
        } else if (token.startsWith("*") && token.endsWith("*")) {
            nodes.push(
                <em key={key} className="italic">
                    {token.slice(1, -1)}
                </em>,
            );
        } else if (token.startsWith("[")) {
            const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
            if (linkMatch) {
                const [, label, rawHref] = linkMatch;
                const { safe, isInternal, href } = sanitizeHref(rawHref);
                if (safe && isInternal) {
                    nodes.push(
                        <Link
                            key={key}
                            href={href}
                            className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                        >
                            {label}
                        </Link>,
                    );
                } else if (safe) {
                    nodes.push(
                        <a
                            key={key}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                        >
                            {label}
                        </a>,
                    );
                } else {
                    nodes.push(label);
                }
            } else {
                nodes.push(token);
            }
        }

        lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
        nodes.push(text.slice(lastIndex));
    }

    return nodes;
}

type Block =
    | { type: "code"; lang: string; content: string }
    | { type: "heading"; level: 1 | 2 | 3; text: string }
    | { type: "ul"; items: string[] }
    | { type: "ol"; items: string[] }
    | { type: "blockquote"; lines: string[] }
    | { type: "paragraph"; lines: string[] };

function parseBlocks(markdown: string): Block[] {
    const normalized = markdown.replace(/\r\n/g, "\n").split("\n");
    const blocks: Block[] = [];
    let i = 0;

    while (i < normalized.length) {
        const line = normalized[i];
        const trimmed = line.trim();

        if (!trimmed) {
            i += 1;
            continue;
        }

        if (trimmed.startsWith("```")) {
            const lang = trimmed.slice(3).trim();
            const codeLines: string[] = [];
            i += 1;
            while (i < normalized.length && !normalized[i].trim().startsWith("```")) {
                codeLines.push(normalized[i]);
                i += 1;
            }
            if (i < normalized.length) {
                i += 1;
            }
            blocks.push({ type: "code", lang, content: codeLines.join("\n") });
            continue;
        }

        const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
        if (headingMatch) {
            blocks.push({
                type: "heading",
                level: headingMatch[1].length as 1 | 2 | 3,
                text: headingMatch[2],
            });
            i += 1;
            continue;
        }

        if (/^[-*]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < normalized.length && /^[-*]\s+/.test(normalized[i].trim())) {
                items.push(normalized[i].trim().replace(/^[-*]\s+/, ""));
                i += 1;
            }
            blocks.push({ type: "ul", items });
            continue;
        }

        if (/^\d+\.\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < normalized.length && /^\d+\.\s+/.test(normalized[i].trim())) {
                items.push(normalized[i].trim().replace(/^\d+\.\s+/, ""));
                i += 1;
            }
            blocks.push({ type: "ol", items });
            continue;
        }

        if (trimmed.startsWith(">")) {
            const quoteLines: string[] = [];
            while (i < normalized.length && normalized[i].trim().startsWith(">")) {
                quoteLines.push(normalized[i].trim().replace(/^>\s?/, ""));
                i += 1;
            }
            blocks.push({ type: "blockquote", lines: quoteLines });
            continue;
        }

        const paraLines: string[] = [];
        while (i < normalized.length) {
            const current = normalized[i].trim();
            if (
                !current ||
                current.startsWith("```") ||
                /^(#{1,3})\s+/.test(current) ||
                /^[-*]\s+/.test(current) ||
                /^\d+\.\s+/.test(current) ||
                current.startsWith(">")
            ) {
                break;
            }
            paraLines.push(current);
            i += 1;
        }
        if (paraLines.length > 0) {
            blocks.push({ type: "paragraph", lines: paraLines });
        }
    }

    return blocks;
}

export function SafeMarkdown({ content, className }: SafeMarkdownProps) {
    const blocks = React.useMemo(() => parseBlocks(content), [content]);

    return (
        <div className={cn("space-y-2.5 text-[13px] leading-relaxed text-on-surface", className)}>
            {blocks.map((block, index) => {
                const key = `block-${index}`;

                switch (block.type) {
                    case "heading": {
                        const headingClass =
                            block.level === 1
                                ? "text-sm font-bold text-on-surface"
                                : block.level === 2
                                  ? "text-[13.5px] font-semibold text-on-surface"
                                  : "text-[13px] font-semibold text-on-surface";
                        return (
                            <div key={key} className={headingClass}>
                                {renderInline(block.text, key)}
                            </div>
                        );
                    }
                    case "code":
                        return (
                            <pre
                                key={key}
                                className="overflow-x-auto rounded-lg border border-outline-variant/40 bg-slate-900 p-3 font-mono text-[11.5px] text-slate-100"
                            >
                                <code>{block.content}</code>
                            </pre>
                        );
                    case "ul":
                        return (
                            <ul key={key} className="list-disc space-y-1 pl-5 marker:text-primary/70">
                                {block.items.map((item, idx) => (
                                    <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
                                ))}
                            </ul>
                        );
                    case "ol":
                        return (
                            <ol key={key} className="list-decimal space-y-1 pl-5 marker:font-medium marker:text-primary/80">
                                {block.items.map((item, idx) => (
                                    <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
                                ))}
                            </ol>
                        );
                    case "blockquote":
                        return (
                            <blockquote
                                key={key}
                                className="border-l-2 border-primary/50 bg-surface-container-low/70 py-1 pl-3 pr-2 text-on-surface-variant italic"
                            >
                                {block.lines.map((line, idx) => (
                                    <p key={`${key}-${idx}`}>{renderInline(line, `${key}-${idx}`)}</p>
                                ))}
                            </blockquote>
                        );
                    case "paragraph":
                        return (
                            <p key={key} className="whitespace-pre-wrap break-words">
                                {block.lines.map((line, idx) => (
                                    <React.Fragment key={`${key}-${idx}`}>
                                        {idx > 0 && " "}
                                        {renderInline(line, `${key}-${idx}`)}
                                    </React.Fragment>
                                ))}
                            </p>
                        );
                }
            })}
        </div>
    );
}
