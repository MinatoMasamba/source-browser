import { useState } from "react";
import { Check, Copy } from "lucide-react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={`${keyPrefix}-c-${idx++}`} className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[11px] text-sky-200">{token.slice(1, -1)}</code>);
    } else {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        nodes.push(<a key={`${keyPrefix}-a-${idx++}`} href={linkMatch[2]} target="_blank" rel="noreferrer" className="text-sky-300 underline underline-offset-2">{linkMatch[1]}</a>);
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function CodeBlock({ language, content }: { language: string; content: string }) {
  const [copied, setCopied] = useState(false);
  const label = /^(sh|bash|shell|zsh)$/i.test(language) ? "Commande" : language ? language.toUpperCase() : "Code";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard indisponible
    }
  };
  return (
    <div className="my-2 overflow-hidden rounded-lg border border-slate-700/80 bg-[#0a1020]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[10px] text-slate-400">
        <span className="font-semibold uppercase tracking-wide text-slate-400">{label}</span>
        <button type="button" onClick={() => void copy()} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
          {copied ? <Check size={11} /> : <Copy size={11} />}
          {copied ? "Copié" : "Copier"}
        </button>
      </div>
      <pre className="mono max-h-[28rem] w-full max-w-full overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] px-3 py-2 text-[11px] leading-relaxed text-slate-200">{content}</pre>
    </div>
  );
}

export default function MarkdownContent({ text }: { text: string }) {
  const clean = String(text ?? "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const lines = clean.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line.trim())) {
      const language = line.trim().replace(/^```/, "").trim();
      const content: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        content.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={`code-${key++}`} language={language} content={content.join("\n")} />);
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const cls = level === 1
        ? "mt-3 mb-1.5 text-[15px] font-semibold text-white"
        : level === 2
          ? "mt-3 mb-1 text-[13px] font-semibold text-slate-100"
          : "mt-2 mb-1 text-[12px] font-semibold text-slate-200";
      blocks.push(<div key={`h-${key++}`} className={cls}>{renderInline(heading[2], `h${key}`)}</div>);
      i++;
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      blocks.push(<hr key={`hr-${key++}`} className="my-3 border-slate-800" />);
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${key++}`} className="my-1.5 list-disc space-y-1 pl-5 text-slate-200">
          {items.map((item, index) => <li key={index}>{renderInline(item, `li-${key}-${index}`)}</li>)}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${key++}`} className="my-1.5 list-decimal space-y-1 pl-5 text-slate-200">
          {items.map((item, index) => <li key={index}>{renderInline(item, `oli-${key}-${index}`)}</li>)}
        </ol>,
      );
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote key={`q-${key++}`} className="my-2 border-l-2 border-sky-500/60 pl-3 text-slate-300">
          {renderInline(quote.join(" "), `q${key}`)}
        </blockquote>,
      );
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const paragraph: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^```/.test(lines[i].trim()) && !/^(#{1,4})\s+/.test(lines[i]) && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^\s*>/.test(lines[i]) && !/^\s*---+\s*$/.test(lines[i])) {
      paragraph.push(lines[i]);
      i++;
    }
    blocks.push(<p key={`p-${key++}`} className="my-1.5 whitespace-pre-wrap break-words">{renderInline(paragraph.join("\n"), `p${key}`)}</p>);
  }

  return <div className="markdown-content min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-[12px] leading-relaxed text-slate-200">{blocks}</div>;
}
