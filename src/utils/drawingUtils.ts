import { Skia, type SkPath } from '@shopify/react-native-skia';

import { DRAWING_COLORS, DRAWING_CONFIG } from '../constants/drawing';
import type { DrawingPoint, DrawingTool } from '../types/drawing';

/**
 * Verifica se existem pontos suficientes para desenhar.
 */
export function hasValidPoints(points: DrawingPoint[]): boolean {
    'worklet';
    return points.length > 0;
}

/**
 * Cria uma identificação única para cada traço.
 */
export function generateStrokeId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Cor e espessura de um traço consoante a ferramenta. */
export function getStrokeStyle(tool: DrawingTool, brushWidth: number) {
    const isEraser = tool === 'eraser';
    return {
        color: isEraser ? DRAWING_COLORS.background : DRAWING_CONFIG.defaultColor,
        // A borracha é um pouco mais larga para ser confortável de usar.
        width: isEraser ? brushWidth * 3 : brushWidth,
    };
}

/**
 * Converte uma lista de pontos num caminho Skia suavizado.
 * Usa curvas quadráticas entre os pontos médios para evitar traços "aos bicos".
 * Um único ponto gera um segmento de comprimento zero, que com
 * `strokeCap="round"` aparece como um ponto redondo.
 *
 * É um worklet: corre tanto na thread de JS como na thread de UI.
 */
export function pointsToPath(points: DrawingPoint[]): SkPath {
    'worklet';
    const path = Skia.PathBuilder.Make();
    if (points.length === 0) return path.detach();

    const first = points[0];
    path.moveTo(first.x, first.y);

    if (points.length === 1) {
        path.lineTo(first.x, first.y);
        return path.detach();
    }

    for (let i = 1; i < points.length - 1; i++) {
        const current = points[i];
        const next = points[i + 1];
        path.quadTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }

    const last = points[points.length - 1];
    path.lineTo(last.x, last.y);
    return path.detach();
}
