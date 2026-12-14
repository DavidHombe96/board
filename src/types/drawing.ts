
export interface DrawingPoint {
    x: number;
    y: number;
    /** "Pressão" de 0 a 1 (stylus real ou simulada pela velocidade). */
    p?: number;
}

export type DrawingTool = 'pen' | 'eraser';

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
