import { Skia, type SkImage, type SkPath } from '@shopify/react-native-skia';

import { CHALK_CONFIG, DRAWING_CONFIG } from '../constants/drawing';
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

/** Cor e espessura base de um traço consoante a ferramenta. */
export function getStrokeStyle(tool: DrawingTool, brushWidth: number) {
    const isEraser = tool === 'eraser';
    return {
        color: DRAWING_CONFIG.defaultColor,
        // A borracha (apagador) é bem mais larga, como um apagador de quadro.
        width: isEraser ? brushWidth * 4 : brushWidth,
    };
}

/**
 * Calcula a próxima "pressão" a partir da velocidade do dedo.
 * Giz rápido deixa traço mais fino; devagar deixa traço mais cheio.
 * Se houver stylus com pressão real, usa essa.
 */
export function nextPressure(previous: number, speed: number, stylusPressure?: number): number {
    'worklet';
    let target: number;
    if (stylusPressure !== undefined && stylusPressure > 0 && stylusPressure < 1) {
        target = stylusPressure;
    } else {
        const t = Math.min(speed / CHALK_CONFIG.maxSpeed, 1);
        target = 1 - CHALK_CONFIG.thinning * t;
    }
    return previous + (target - previous) * CHALK_CONFIG.pressureSmoothing;
}

/**
 * Converte os pontos num contorno preenchido com largura variável,
 * à semelhança do "perfect-freehand", mas compacto e a correr como worklet.
 *
 * - Cada ponto tem uma largura derivada da pressão.
 * - As margens esquerda/direita são suavizadas com curvas quadráticas.
 * - As pontas são semicírculos exactos (cónicas) no mesmo contorno,
 *   para não haver sobreposições que abram "buracos" no preenchimento.
 *
 * `variable = false` ignora a pressão (usado pela borracha).
 */
export function buildStrokePath(points: DrawingPoint[], baseWidth: number, variable: boolean): SkPath {
    'worklet';
    const builder = Skia.PathBuilder.Make();
    const n = points.length;
    if (n === 0) return builder.detach();

    const radiusOf = (pt: DrawingPoint) => {
        'worklet';
        if (!variable) return baseWidth / 2;
        const p = pt.p ?? 1;
        return (baseWidth * (CHALK_CONFIG.minScale + CHALK_CONFIG.rangeScale * p)) / 2;
    };

    if (n === 1) {
        builder.addCircle(points[0].x, points[0].y, radiusOf(points[0]));
        return builder.detach();
    }

    const lx: number[] = [];
    const ly: number[] = [];
    const rx: number[] = [];
    const ry: number[] = [];
    const radii: number[] = [];
    const fx: number[] = [];
    const fy: number[] = [];
    let ndx = 0;
    let ndy = -1;

    for (let i = 0; i < n; i++) {
        const prev = points[i > 0 ? i - 1 : 0];
        const next = points[i < n - 1 ? i + 1 : n - 1];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.0001) {
            // Normal à direcção do traço.
            ndx = -dy / len;
            ndy = dx / len;
        }
        const r = radiusOf(points[i]);
        radii.push(r);
        // Direcção de avanço (rodar a normal 90°).
        fx.push(ndy);
        fy.push(-ndx);
        lx.push(points[i].x + ndx * r);
        ly.push(points[i].y + ndy * r);
        rx.push(points[i].x - ndx * r);
        ry.push(points[i].y - ndy * r);
    }

    const w = Math.SQRT1_2; // peso da cónica para um quarto de círculo
    const e = n - 1;

    // Margem esquerda (ida).
    builder.moveTo(lx[0], ly[0]);
    for (let i = 1; i < e; i++) {
        builder.quadTo(lx[i], ly[i], (lx[i] + lx[i + 1]) / 2, (ly[i] + ly[i + 1]) / 2);
    }
    builder.lineTo(lx[e], ly[e]);

    // Ponta final.
    const re = radii[e];
    builder.conicTo(lx[e] + fx[e] * re, ly[e] + fy[e] * re, points[e].x + fx[e] * re, points[e].y + fy[e] * re, w);
    builder.conicTo(rx[e] + fx[e] * re, ry[e] + fy[e] * re, rx[e], ry[e], w);

    // Margem direita (volta).
    for (let i = e - 1; i > 0; i--) {
        builder.quadTo(rx[i], ry[i], (rx[i] + rx[i - 1]) / 2, (ry[i] + ry[i - 1]) / 2);
    }
    builder.lineTo(rx[0], ry[0]);

    // Ponta inicial.
    const r0 = radii[0];
    builder.conicTo(rx[0] - fx[0] * r0, ry[0] - fy[0] * r0, points[0].x - fx[0] * r0, points[0].y - fy[0] * r0, w);
    builder.conicTo(lx[0] - fx[0] * r0, ly[0] - fy[0] * r0, lx[0], ly[0], w);
    builder.close();

    return builder.detach();
}

/**
 * Gera um pequeno azulejo (256×256, repetível) de ruído branco com alfa variável.
 * Usado como máscara: dá ao traço o aspecto granulado do giz e
 * à ardósia uma textura subtil. Gerado uma vez, depois só é repetido.
 */
export function createGrainTile(size = 256): SkImage | null {
    const surface = Skia.Surface.Make(size, size);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    const paint = Skia.Paint();
    paint.setShader(Skia.Shader.MakeFractalNoise(0.45, 0.45, 2, 7, size, size));
    // RGB = branco; alfa = 3.5·R − 0.65 → quase sólido, com pequenas falhas (o grão do giz).
    paint.setColorFilter(
        Skia.ColorFilter.MakeMatrix([
            0, 0, 0, 0, 1,
            0, 0, 0, 0, 1,
            0, 0, 0, 0, 1,
            3.5, 0, 0, 0, -0.65,
        ]),
    );
    canvas.drawRect(Skia.XYWHRect(0, 0, size, size), paint);
    surface.flush();
    return surface.makeImageSnapshot();
}
