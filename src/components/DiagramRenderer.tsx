import { useRef, useState } from 'react';
import { Check, Download, ImageDown, Maximize2, X } from 'lucide-react';
import { triggerBlobDownload } from '../lib/mediaCapabilities';

export type DiagramType = 'flowchart' | 'mindmap' | 'comparison' | 'timeline' | 'layers';
export type DiagramTone = 'primary' | 'accent' | 'success' | 'warning' | 'neutral';

export interface DiagramNode {
  id: string;
  label: string;
  detail?: string;
  step?: string;
  tone?: DiagramTone;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramColumn {
  title: string;
  points: string[];
}

export interface DiagramData {
  type: DiagramType;
  title: string;
  subtitle?: string;
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
  columns?: DiagramColumn[];
}

const TONE_PALETTE: Record<DiagramTone, { fill: string; stroke: string; badge: string; text: string }> = {
  primary: { fill: '#1a1536', stroke: '#8b5cf6', badge: '#7c3aed', text: '#ede9fe' },
  accent: { fill: '#0f2036', stroke: '#38bdf8', badge: '#0284c7', text: '#e0f2fe' },
  success: { fill: '#0f2620', stroke: '#34d399', badge: '#059669', text: '#d1fae5' },
  warning: { fill: '#2a200f', stroke: '#fbbf24', badge: '#d97706', text: '#fef3c7' },
  neutral: { fill: '#141726', stroke: '#475569', badge: '#334155', text: '#f1f5f9' },
};

const BRANCH_TONES: DiagramTone[] = ['primary', 'accent', 'success', 'warning'];

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  const usedWords = lines.join(' ').split(/\s+/).length;
  if (usedWords < words.length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length > maxChars - 2 ? `${last.slice(0, maxChars - 2)}…` : `${last}…`;
  }
  return lines;
}

function renderFlowchartSvg(data: DiagramData, svgId: string) {
  const nodes = data.nodes || [];
  const edges = data.edges || [];
  if (nodes.length === 0) return null;

  const width = 680;
  const nodeW = 480;
  const nodeX = (width - nodeW) / 2;
  const nodeH = 74;
  const gapY = 44;
  const headerH = data.subtitle ? 72 : 52;
  const height = headerH + nodes.length * nodeH + Math.max(0, nodes.length - 1) * gapY + 34;

  const positions = new Map<string, { x: number; y: number; cx: number; top: number; bottom: number }>();
  nodes.forEach((n, idx) => {
    const y = headerH + idx * (nodeH + gapY);
    positions.set(n.id, { x: nodeX, y, cx: width / 2, top: y, bottom: y + nodeH });
  });

  // Fallback linear edges when none provided
  const effectiveEdges: DiagramEdge[] =
    edges.length > 0
      ? edges
      : nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id }));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label={data.title}
    >
      <defs>
        <marker
          id={`arrow-${svgId}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#818cf8" />
        </marker>
        <linearGradient id={`bg-${svgId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0c0e1a" />
          <stop offset="100%" stopColor="#111322" />
        </linearGradient>
      </defs>

      <rect width={width} height={height} rx="18" fill={`url(#bg-${svgId})`} stroke="rgba(255,255,255,0.08)" />
      <text x={width / 2} y="32" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
        {data.title}
      </text>
      {data.subtitle && (
        <text x={width / 2} y="53" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
          {data.subtitle.slice(0, 88)}
        </text>
      )}

      {effectiveEdges.map((edge, idx) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (!from || !to) return null;
        const fromIdx = nodes.findIndex((n) => n.id === edge.from);
        const toIdx = nodes.findIndex((n) => n.id === edge.to);
        const isAdjacentDown = toIdx === fromIdx + 1;
        if (isAdjacentDown) {
          const midY = (from.bottom + to.top) / 2;
          return (
            <g key={`e-${idx}`}>
              <line
                x1={from.cx}
                y1={from.bottom}
                x2={to.cx}
                y2={to.top - 4}
                stroke="#818cf8"
                strokeWidth="2.2"
                markerEnd={`url(#arrow-${svgId})`}
              />
              {edge.label && (
                <g>
                  <rect x={from.cx + 10} y={midY - 10} width={Math.min(180, edge.label.length * 7 + 16)} height="20" rx="6" fill="#1e2238" stroke="#6366f1" strokeWidth="1" />
                  <text x={from.cx + 18} y={midY + 4} fill="#cbd5e1" fontSize="10.5" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                    {edge.label.slice(0, 26)}
                  </text>
                </g>
              )}
            </g>
          );
        }
        // Non-adjacent branch loops cleanly around the right side
        const loopX = width - 48 - (idx % 3) * 14;
        const pathD = `M ${from.x + nodeW} ${from.y + nodeH / 2} L ${loopX} ${from.y + nodeH / 2} L ${loopX} ${to.y + nodeH / 2} L ${to.x + nodeW + 4} ${to.y + nodeH / 2}`;
        return (
          <g key={`e-${idx}`}>
            <path d={pathD} fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="5 4" markerEnd={`url(#arrow-${svgId})`} />
            {edge.label && (
              <text x={loopX - 6} y={(from.y + to.y) / 2 + nodeH / 2} textAnchor="end" fill="#7dd3fc" fontSize="10" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                {edge.label.slice(0, 18)}
              </text>
            )}
          </g>
        );
      })}

      {nodes.map((node, idx) => {
        const pos = positions.get(node.id)!;
        const palette = TONE_PALETTE[node.tone || (idx === 0 ? 'primary' : idx === nodes.length - 1 ? 'success' : 'accent')];
        const titleLines = wrapLines(node.label, 42, 1);
        const detailLines = node.detail ? wrapLines(node.detail, 54, 2) : [];
        return (
          <g key={node.id}>
            <rect x={pos.x} y={pos.y} width={nodeW} height={nodeH} rx="14" fill={palette.fill} stroke={palette.stroke} strokeWidth="1.6" />
            <circle cx={pos.x + 28} cy={pos.y + nodeH / 2} r="14" fill={palette.badge} />
            <text x={pos.x + 28} y={pos.y + nodeH / 2 + 4.5} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {node.step ? (node.step.match(/\d+/)?.[0] || node.step.slice(0, 2)).slice(0, 3) : idx + 1}
            </text>
            <text x={pos.x + 56} y={pos.y + (detailLines.length > 0 ? 27 : 42)} fill={palette.text} fontSize="14" fontWeight="700" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              {titleLines[0]}
            </text>
            {detailLines.map((line, li) => (
              <text key={li} x={pos.x + 56} y={pos.y + 46 + li * 14} fill="#94a3b8" fontSize="11.5" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function renderMindmapSvg(data: DiagramData, svgId: string) {
  const nodes = data.nodes || [];
  if (nodes.length === 0) return null;

  const center = nodes[0];
  const branches = nodes.slice(1, 9);
  const left = branches.filter((_, i) => i % 2 === 0);
  const right = branches.filter((_, i) => i % 2 === 1);
  const maxSide = Math.max(left.length, right.length, 1);

  const width = 780;
  const headerH = data.subtitle ? 68 : 48;
  const branchH = 66;
  const branchGap = 18;
  const bodyH = Math.max(220, maxSide * branchH + (maxSide - 1) * branchGap);
  const height = headerH + bodyH + 34;

  const cx = width / 2;
  const cy = headerH + bodyH / 2;
  const cW = 190;
  const cH = 74;
  const bW = 225;

  const renderSide = (list: DiagramNode[], side: 'left' | 'right') => {
    const totalH = list.length * branchH + Math.max(0, list.length - 1) * branchGap;
    const startY = cy - totalH / 2;
    return list.map((node, idx) => {
      const tone = node.tone || BRANCH_TONES[(idx + (side === 'right' ? 2 : 0)) % BRANCH_TONES.length];
      const pal = TONE_PALETTE[tone];
      const bx = side === 'left' ? 30 : width - 30 - bW;
      const by = startY + idx * (branchH + branchGap);
      const startX = side === 'left' ? cx - cW / 2 : cx + cW / 2;
      const endX = side === 'left' ? bx + bW : bx;
      const endY = by + branchH / 2;
      const ctrlOffset = side === 'left' ? -55 : 55;
      const d = `M ${startX} ${cy} C ${startX + ctrlOffset} ${cy}, ${endX - ctrlOffset} ${endY}, ${endX} ${endY}`;
      const labelLines = wrapLines(node.label, 26, 1);
      const detailLines = node.detail ? wrapLines(node.detail, 31, 2) : [];

      return (
        <g key={node.id}>
          <path d={d} fill="none" stroke={pal.stroke} strokeWidth="2.2" opacity="0.85" />
          <circle cx={endX} cy={endY} r="3.5" fill={pal.stroke} />
          <rect x={bx} y={by} width={bW} height={branchH} rx="12" fill={pal.fill} stroke={pal.stroke} strokeWidth="1.5" />
          <text x={bx + 14} y={by + (detailLines.length > 0 ? 24 : 38)} fill={pal.text} fontSize="12.5" fontWeight="700" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
            {labelLines[0]}
          </text>
          {detailLines.map((line, li) => (
            <text key={li} x={bx + 14} y={by + 41 + li * 13} fill="#94a3b8" fontSize="10.5" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              {line}
            </text>
          ))}
        </g>
      );
    });
  };

  const centerLines = wrapLines(center.label, 18, 2);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none" role="img" aria-label={data.title}>
      <defs>
        <linearGradient id={`mm-bg-${svgId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0c0e1a" />
          <stop offset="100%" stopColor="#121427" />
        </linearGradient>
        <linearGradient id={`mm-hub-${svgId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect width={width} height={height} rx="18" fill={`url(#mm-bg-${svgId})`} stroke="rgba(255,255,255,0.08)" />
      <text x={cx} y="30" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
        {data.title}
      </text>
      {data.subtitle && (
        <text x={cx} y="50" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
          {data.subtitle.slice(0, 92)}
        </text>
      )}
      {renderSide(left, 'left')}
      {renderSide(right, 'right')}
      <rect x={cx - cW / 2} y={cy - cH / 2} width={cW} height={cH} rx="18" fill={`url(#mm-hub-${svgId})`} stroke="#c4b5fd" strokeWidth="2" />
      {centerLines.map((line, i) => (
        <text
          key={i}
          x={cx}
          y={cy + (centerLines.length === 1 ? 5 : i === 0 ? -4 : 15)}
          textAnchor="middle"
          fill="#ffffff"
          fontSize="14.5"
          fontWeight="700"
          fontFamily="Outfit, system-ui, sans-serif"
        >
          {line}
        </text>
      ))}
    </svg>
  );
}

function renderTimelineSvg(data: DiagramData, svgId: string) {
  const nodes = data.nodes || [];
  if (nodes.length === 0) return null;

  const width = 760;
  const headerH = data.subtitle ? 72 : 52;
  const rowH = 74;
  const gapY = 18;
  const height = headerH + nodes.length * rowH + (nodes.length - 1) * gapY + 34;
  const spineX = 96;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none" role="img" aria-label={data.title}>
      <rect width={width} height={height} rx="18" fill="#0d101d" stroke="rgba(255,255,255,0.08)" />
      <text x={width / 2} y="32" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
        {data.title}
      </text>
      {data.subtitle && (
        <text x={width / 2} y="52" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
          {data.subtitle.slice(0, 90)}
        </text>
      )}
      {nodes.length > 1 && (
        <line
          x1={spineX}
          y1={headerH + rowH / 2}
          x2={spineX}
          y2={headerH + (nodes.length - 1) * (rowH + gapY) + rowH / 2}
          stroke="#4f46e5"
          strokeWidth="3"
        />
      )}
      {nodes.map((node, idx) => {
        const y = headerH + idx * (rowH + gapY);
        const pal = TONE_PALETTE[node.tone || BRANCH_TONES[idx % BRANCH_TONES.length]];
        const titleLines = wrapLines(node.label, 52, 1);
        const detailLines = node.detail ? wrapLines(node.detail, 66, 2) : [];
        return (
          <g key={node.id}>
            <text x={spineX - 24} y={y + rowH / 2 + 4} textAnchor="end" fill="#a5b4fc" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {(node.step || `Step ${idx + 1}`).slice(0, 10)}
            </text>
            <circle cx={spineX} cy={y + rowH / 2} r="9" fill={pal.badge} stroke="#ffffff" strokeWidth="2" />
            <rect x={spineX + 28} y={y} width={width - spineX - 58} height={rowH} rx="12" fill={pal.fill} stroke={pal.stroke} strokeWidth="1.4" />
            <text x={spineX + 46} y={y + (detailLines.length > 0 ? 27 : 42)} fill={pal.text} fontSize="13.5" fontWeight="700" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              {titleLines[0]}
            </text>
            {detailLines.map((line, li) => (
              <text key={li} x={spineX + 46} y={y + 45 + li * 14} fill="#94a3b8" fontSize="11.5" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function renderLayersSvg(data: DiagramData, svgId: string) {
  const nodes = data.nodes || [];
  if (nodes.length === 0) return null;

  const width = 720;
  const headerH = data.subtitle ? 72 : 52;
  const layerH = 68;
  const gapY = 14;
  const height = headerH + nodes.length * layerH + (nodes.length - 1) * gapY + 34;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none" role="img" aria-label={data.title}>
      <rect width={width} height={height} rx="18" fill="#0d101d" stroke="rgba(255,255,255,0.08)" />
      <text x={width / 2} y="32" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
        {data.title}
      </text>
      {data.subtitle && (
        <text x={width / 2} y="52" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
          {data.subtitle.slice(0, 88)}
        </text>
      )}
      {nodes.map((node, idx) => {
        const y = headerH + idx * (layerH + gapY);
        const pal = TONE_PALETTE[node.tone || BRANCH_TONES[idx % BRANCH_TONES.length]];
        const inset = idx * 8;
        const rectW = width - 80 - inset * 2;
        const rx = 40 + inset;
        const detailLines = node.detail ? wrapLines(node.detail, 64, 2) : [];
        return (
          <g key={node.id}>
            <rect x={rx} y={y} width={rectW} height={layerH} rx="12" fill={pal.fill} stroke={pal.stroke} strokeWidth="1.6" />
            <rect x={rx + 12} y={y + 20} width="76" height="28" rx="8" fill={pal.badge} />
            <text x={rx + 50} y={y + 38} textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {(node.step || `L${idx + 1}`).slice(0, 8)}
            </text>
            <text x={rx + 104} y={y + (detailLines.length > 0 ? 28 : 40)} fill={pal.text} fontSize="14" fontWeight="700" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              {wrapLines(node.label, 48, 1)[0]}
            </text>
            {detailLines.map((line, li) => (
              <text key={li} x={rx + 104} y={y + 46 + li * 13} fill="#94a3b8" fontSize="11" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function renderComparisonSvg(data: DiagramData) {
  const columns =
    data.columns && data.columns.length > 0
      ? data.columns
      : (data.nodes || []).slice(0, 3).map((n) => ({
          title: n.label,
          points: n.detail ? [n.detail] : [],
        }));
  if (columns.length === 0) return null;

  const width = 760;
  const colGap = 18;
  const padX = 28;
  const colW = (width - padX * 2 - colGap * (columns.length - 1)) / columns.length;
  const maxPoints = Math.max(...columns.map((c) => c.points.length), 1);
  const headerH = data.subtitle ? 72 : 52;
  const colH = 54 + maxPoints * 46 + 18;
  const height = headerH + colH + 30;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none" role="img" aria-label={data.title}>
      <rect width={width} height={height} rx="18" fill="#0d101d" stroke="rgba(255,255,255,0.08)" />
      <text x={width / 2} y="32" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
        {data.title}
      </text>
      {data.subtitle && (
        <text x={width / 2} y="52" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
          {data.subtitle.slice(0, 90)}
        </text>
      )}
      {columns.map((col, ci) => {
        const pal = TONE_PALETTE[BRANCH_TONES[ci % BRANCH_TONES.length]];
        const x = padX + ci * (colW + colGap);
        const y = headerH;
        return (
          <g key={ci}>
            <rect x={x} y={y} width={colW} height={colH} rx="14" fill={pal.fill} stroke={pal.stroke} strokeWidth="1.5" />
            <rect x={x} y={y} width={colW} height="42" rx="14" fill={pal.badge} />
            <rect x={x} y={y + 28} width={colW} height="14" fill={pal.badge} />
            <text x={x + colW / 2} y={y + 27} textAnchor="middle" fill="#ffffff" fontSize="13.5" fontWeight="700" fontFamily="Outfit, system-ui, sans-serif">
              {col.title.slice(0, 28)}
            </text>
            {col.points.map((pt, pi) => {
              const lines = wrapLines(pt, Math.max(18, Math.floor(colW / 7.8)), 2);
              const py = y + 66 + pi * 46;
              return (
                <g key={pi}>
                  <circle cx={x + 16} cy={py - 4} r="3" fill={pal.stroke} />
                  {lines.map((line, li) => (
                    <text key={li} x={x + 26} y={py + li * 14} fill="#e2e8f0" fontSize="11.5" fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

interface Props {
  diagram: DiagramData;
}

export function DiagramRenderer({ diagram }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [savedType, setSavedType] = useState<'svg' | 'png' | null>(null);
  const [uid] = useState(() => Math.random().toString(36).slice(2, 8));

  const renderSvg = (instanceKey: string) => {
    switch (diagram.type) {
      case 'mindmap':
        return renderMindmapSvg(diagram, instanceKey);
      case 'timeline':
        return renderTimelineSvg(diagram, instanceKey);
      case 'layers':
        return renderLayersSvg(diagram, instanceKey);
      case 'comparison':
        return renderComparisonSvg(diagram);
      case 'flowchart':
      default:
        return renderFlowchartSvg(diagram, instanceKey);
    }
  };

  const getSerializedSvg = (): string | null => {
    const svg = containerRef.current?.querySelector('svg');
    if (!svg) return null;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svg);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return source;
  };

  const fileSlug = diagram.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36) || 'vision-diagram';

  const handleDownloadSvg = () => {
    const source = getSerializedSvg();
    if (!source) return;
    triggerBlobDownload(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }), `${fileSlug}.svg`);
    setSavedType('svg');
    window.setTimeout(() => setSavedType(null), 1800);
  };

  const handleDownloadPng = () => {
    const svg = containerRef.current?.querySelector('svg');
    const source = getSerializedSvg();
    if (!svg || !source) return;
    const viewBox = svg.getAttribute('viewBox')?.split(' ').map(Number);
    const w = viewBox && viewBox[2] ? viewBox[2] : 760;
    const h = viewBox && viewBox[3] ? viewBox[3] : 460;
    const scale = 2;

    const img = new Image();
    const blobUrl = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w * scale;
        canvas.height = h * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#09090f';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            if (blob) {
              triggerBlobDownload(blob, `${fileSlug}.png`);
              setSavedType('png');
              window.setTimeout(() => setSavedType(null), 1800);
            }
          }, 'image/png');
        }
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    };
    img.onerror = () => URL.revokeObjectURL(blobUrl);
    img.src = blobUrl;
  };

  const svgContent = renderSvg(uid);
  if (!svgContent) return null;

  return (
    <>
      <div className="mt-2.5 overflow-hidden rounded-xl border border-violet-400/25 bg-[#0b0d17]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-2">
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
              {diagram.type}
            </span>
            <span className="ml-2 text-xs font-semibold text-white">{diagram.title}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-sky-400/40 hover:text-white"
              title="Expand diagram"
            >
              <Maximize2 className="h-3 w-3" />
              Zoom
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-sky-400/40 hover:text-white"
              title="Download PNG image"
            >
              {savedType === 'png' ? <Check className="h-3 w-3 text-emerald-400" /> : <ImageDown className="h-3 w-3" />}
              PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-sky-400/40 hover:text-white"
              title="Download SVG vector"
            >
              {savedType === 'svg' ? <Check className="h-3 w-3 text-emerald-400" /> : <Download className="h-3 w-3" />}
              SVG
            </button>
          </div>
        </div>
        <div ref={containerRef} className="overflow-x-auto p-2.5 vision-subtle-scroll">
          {svgContent}
        </div>
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-6"
          onClick={() => setExpanded(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-violet-400/30 bg-[#0c0e1a] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold text-white">{diagram.title}</p>
                {diagram.subtitle && <p className="truncate text-xs text-[#94A3B8]">{diagram.subtitle}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  Save PNG
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" />
                  SVG
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close diagram preview"
                  className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 vision-subtle-scroll">
              {renderSvg(`${uid}-zoom`)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
