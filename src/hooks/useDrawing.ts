import { useCallback, useReducer } from 'react';

import { DRAWING_COLORS, DRAWING_CONFIG } from '../constants/drawing';
import type { DrawingPoint, DrawingStroke, DrawingTool } from '../types/drawing';
import { generateStrokeId } from '../utils/drawingUtils';

/**
 * Estado do quadro.
 * `past` e `future` guardam "fotografias" da lista de traços,
 * o que permite desfazer/refazer qualquer operação (incluindo limpar).
 */
interface DrawingState {
    strokes: DrawingStroke[];
    currentStroke: DrawingStroke | null;
    past: DrawingStroke[][];
    future: DrawingStroke[][];
    tool: DrawingTool;
    brushWidth: number;
}

type DrawingAction =
    | { type: 'start'; point: DrawingPoint }
    | { type: 'add'; point: DrawingPoint }
    | { type: 'finish' }
    | { type: 'undo' }
    | { type: 'redo' }
    | { type: 'clear' }
    | { type: 'tool'; tool: DrawingTool }
    | { type: 'width'; width: number };

const MAX_HISTORY = 100;

const initialState: DrawingState = {
    strokes: [],
    currentStroke: null,
    past: [],
    future: [],
    tool: DRAWING_CONFIG.defaultTool,
    brushWidth: DRAWING_CONFIG.defaultWidth,
};

/** Grava o estado actual no histórico e aplica a nova lista de traços. */
function commit(state: DrawingState, strokes: DrawingStroke[]): DrawingState {
    return {
        ...state,
        strokes,
        currentStroke: null,
        past: [...state.past, state.strokes].slice(-MAX_HISTORY),
        future: [],
    };
}

function reducer(state: DrawingState, action: DrawingAction): DrawingState {
    switch (action.type) {
        case 'start': {
            const isEraser = state.tool === 'eraser';
            return {
                ...state,
                currentStroke: {
                    id: generateStrokeId(),
                    points: [action.point],
                    color: isEraser ? DRAWING_COLORS.background : DRAWING_CONFIG.defaultColor,
                    // A borracha é um pouco mais larga para ser confortável de usar.
                    width: isEraser ? state.brushWidth * 3 : state.brushWidth,
                    tool: state.tool,
                },
            };
        }
        case 'add': {
            if (!state.currentStroke) return state;
            return {
                ...state,
                currentStroke: {
                    ...state.currentStroke,
                    points: [...state.currentStroke.points, action.point],
                },
            };
        }
        case 'finish': {
            if (!state.currentStroke) return state;
            return commit(state, [...state.strokes, state.currentStroke]);
        }
        case 'undo': {
            if (state.past.length === 0) return state;
            return {
                ...state,
                strokes: state.past[state.past.length - 1],
                currentStroke: null,
                past: state.past.slice(0, -1),
                future: [...state.future, state.strokes],
            };
        }
        case 'redo': {
            if (state.future.length === 0) return state;
            return {
                ...state,
                strokes: state.future[state.future.length - 1],
                currentStroke: null,
                past: [...state.past, state.strokes],
                future: state.future.slice(0, -1),
            };
        }
        case 'clear': {
            if (state.strokes.length === 0) return state;
            return commit(state, []);
        }
        case 'tool':
            return { ...state, tool: action.tool };
        case 'width':
            return { ...state, brushWidth: action.width };
    }
}

export function useDrawing() {
    const [state, dispatch] = useReducer(reducer, initialState);

    const startStroke = useCallback((point: DrawingPoint) => dispatch({ type: 'start', point }), []);
    const addPoint = useCallback((point: DrawingPoint) => dispatch({ type: 'add', point }), []);
    const finishStroke = useCallback(() => dispatch({ type: 'finish' }), []);
    const undo = useCallback(() => dispatch({ type: 'undo' }), []);
    const redo = useCallback(() => dispatch({ type: 'redo' }), []);
    const clearCanvas = useCallback(() => dispatch({ type: 'clear' }), []);
    const changeTool = useCallback((tool: DrawingTool) => dispatch({ type: 'tool', tool }), []);
    const changeBrushWidth = useCallback((width: number) => dispatch({ type: 'width', width }), []);

    return {
        strokes: state.strokes,
        currentStroke: state.currentStroke,
        tool: state.tool,
        brushWidth: state.brushWidth,
        startStroke,
        addPoint,
        finishStroke,
        undo,
        redo,
        clearCanvas,
        changeTool,
        changeBrushWidth,
        canUndo: state.past.length > 0,
        canRedo: state.future.length > 0,
        canClear: state.strokes.length > 0,
    };
}
