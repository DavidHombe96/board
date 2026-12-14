import { useCallback, useReducer } from 'react';

import { DRAWING_CONFIG } from '../constants/drawing';
import type { DrawingPoint, DrawingStroke, DrawingTool } from '../types/drawing';
import { generateStrokeId, getStrokeStyle } from '../utils/drawingUtils';

/**
 * Estado do quadro.
 * `past` e `future` guardam "fotografias" da lista de traços,
 * o que permite desfazer/refazer qualquer operação (incluindo limpar).
 */
interface DrawingState {
    strokes: DrawingStroke[];
    past: DrawingStroke[][];
    future: DrawingStroke[][];
    tool: DrawingTool;
    brushWidth: number;
}

type DrawingAction =
    | { type: 'commit'; points: DrawingPoint[] }
    | { type: 'undo' }
    | { type: 'redo' }
    | { type: 'clear' }
    | { type: 'tool'; tool: DrawingTool }
    | { type: 'width'; width: number };

const MAX_HISTORY = 100;

const initialState: DrawingState = {
    strokes: [],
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
        past: [...state.past, state.strokes].slice(-MAX_HISTORY),
        future: [],
    };
}

function reducer(state: DrawingState, action: DrawingAction): DrawingState {
    switch (action.type) {
        case 'commit': {
            if (action.points.length === 0) return state;
            const style = getStrokeStyle(state.tool, state.brushWidth);
            const stroke: DrawingStroke = {
                id: generateStrokeId(),
                points: action.points,
                color: style.color,
                width: style.width,
                tool: state.tool,
            };
            return commit(state, [...state.strokes, stroke]);
        }
        case 'undo': {
            if (state.past.length === 0) return state;
            return {
                ...state,
                strokes: state.past[state.past.length - 1],
                past: state.past.slice(0, -1),
                future: [...state.future, state.strokes],
            };
        }
        case 'redo': {
            if (state.future.length === 0) return state;
            return {
                ...state,
                strokes: state.future[state.future.length - 1],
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

    /** Recebe o traço completo quando o dedo levanta. */
    const commitStroke = useCallback(
        (points: DrawingPoint[]) => dispatch({ type: 'commit', points }),
        [],
    );
    const undo = useCallback(() => dispatch({ type: 'undo' }), []);
    const redo = useCallback(() => dispatch({ type: 'redo' }), []);
    const clearCanvas = useCallback(() => dispatch({ type: 'clear' }), []);
    const changeTool = useCallback((tool: DrawingTool) => dispatch({ type: 'tool', tool }), []);
    const changeBrushWidth = useCallback((width: number) => dispatch({ type: 'width', width }), []);

    return {
        strokes: state.strokes,
        tool: state.tool,
        brushWidth: state.brushWidth,
        commitStroke,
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
