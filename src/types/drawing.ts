
export interface DrawingPoint {
    x: number;
    y: number;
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
