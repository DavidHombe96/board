
export const DRAWING_COLORS = {
    background: '#000000',
    primary: '#FFFFFF',
    secondary: '#A0A0A0',
    surface: '#151515',
    border: '#292929',
};

export const DRAWING_CONFIG = {
    defaultColor: DRAWING_COLORS.primary,
    defaultWidth: 4,
    minWidth: 2,
    maxWidth: 12,
    defaultTool: 'pen' as const,
};

/** Espessuras disponíveis no seletor do marcador. */
export const BRUSH_WIDTHS = [2, 4, 6, 9, 12] as const;
