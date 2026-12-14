import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { DrawingPoint } from '../types/drawing';

/**
 * Verifica se existem pontos suficientes para desenhar.
 */
export function hasValidPoints(points: DrawingPoint[]): boolean {
    return points.length > 0;
}

/**
 * Cria uma identificação única para cada traço.
 */
export function generateStrokeId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Converte uma lista de pontos num caminho Skia suavizado.
 * Usa curvas quadráticas entre os pontos médios para evitar traços "aos bicos".
 * Um único ponto gera um segmento de comprimento zero, que com
 * `strokeCap="round"` aparece como um ponto redondo.
 */
export function pointsToPath(points: DrawingPoint[]): SkPath {
    const path = Skia.PathBuilder.Make();
    if (!hasValidPoints(points)) return path.detach();

    const [first] = points;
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
