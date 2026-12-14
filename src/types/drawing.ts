
export interface DrawingPoint {
    x: number;
    y: number;
    /** "Pressão" de 0 a 1 (stylus real ou simulada pela velocidade). */
    p?: number;
}

/**
 * - `pen`: giz
 * - `eraser`: apaga a área por onde passa
 * - `strokeEraser`: apaga o traço inteiro em que tocar
 */
export type DrawingTool = 'pen' | 'eraser' | 'strokeEraser';

export interface DrawingStroke {
    id: string;
    points: DrawingPoint[];
    color: string;
    width: number;
    tool: DrawingTool;
}

export interface DrawingDocument {
    id: string;
    strokes: DrawingStroke[];
    backgroundColor: string;
    createdAt: string;
    updatedAt: string;
}
