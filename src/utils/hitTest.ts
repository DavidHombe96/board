import { CHALK_CONFIG } from '../constants/drawing';
import type { DrawingStroke } from '../types/drawing';

/**
 * Versão "achatada" de um traço, pronta a ser copiada para a thread de UI
 * e testada a cada frame pela borracha de traço.
 */
export interface HitEntry {
    id: string;
    /** Pontos em sequência: [x0, y0, x1, y1, ...] */
    pts: number[];
    /** Raio máximo do traço. */
    r: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

/** Raio da borracha de traço (pt): quão perto do traço é preciso passar. */
export const STROKE_ERASER_RADIUS = 10;

/** Constrói o índice de colisão. Os traços da borracha de área são ignorados. */
export function buildHitIndex(strokes: DrawingStroke[]): HitEntry[] {
    const index: HitEntry[] = [];
    for (const stroke of strokes) {
        if (stroke.tool !== 'pen' || stroke.points.length === 0) continue;
        const pts: number[] = [];
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const p of stroke.points) {
            pts.push(p.x, p.y);
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
        }
        const r = (stroke.width * (CHALK_CONFIG.minScale + CHALK_CONFIG.rangeScale)) / 2;
        index.push({ id: stroke.id, pts, r, minX, minY, maxX, maxY });
    }
    return index;
}

/** Distância² de um ponto a um segmento. */
function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    'worklet';
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + t * dx - px;
    const cy = ay + t * dy - py;
    return cx * cx + cy * cy;
}

/**
 * Devolve os ids dos traços tocados pela borracha ao mover-se de (x0,y0) para (x1,y1).
 * O movimento é subdividido para que um gesto rápido não "salte" por cima de um traço fino.
 * `skip` contém os ids já apagados neste gesto.
 */
export function hitTestSegment(
    index: HitEntry[],
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    eraserRadius: number,
    skip: Record<string, boolean>,
): string[] {
    'worklet';
    const hits: string[] = [];
    const segMinX = Math.min(x0, x1);
    const segMaxX = Math.max(x0, x1);
    const segMinY = Math.min(y0, y1);
    const segMaxY = Math.max(y0, y1);
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));

    for (let k = 0; k < index.length; k++) {
        const entry = index[k];
        if (skip[entry.id]) continue;
        const reach = entry.r + eraserRadius;
        // Rejeição rápida pela caixa envolvente.
        if (
            segMaxX < entry.minX - reach ||
            segMinX > entry.maxX + reach ||
            segMaxY < entry.minY - reach ||
            segMinY > entry.maxY + reach
        ) {
            continue;
        }

        const reachSq = reach * reach;
        const pts = entry.pts;
        let hit = false;

        for (let s = 0; s <= steps && !hit; s++) {
            const t = s / steps;
            const qx = x0 + (x1 - x0) * t;
            const qy = y0 + (y1 - y0) * t;
            if (pts.length === 2) {
                const dx = pts[0] - qx;
                const dy = pts[1] - qy;
                hit = dx * dx + dy * dy <= reachSq;
                continue;
            }
            for (let i = 0; i + 3 < pts.length; i += 2) {
                if (distToSegmentSq(qx, qy, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]) <= reachSq) {
                    hit = true;
                    break;
                }
            }
        }

        if (hit) hits.push(entry.id);
    }
    return hits;
}
