
export const DRAWING_COLORS = {
    background: '#000000',
    /** Ardósia: quase preta, com um ligeiríssimo tom esverdeado. */
    board: '#0B0D0C',
    /** Giz: branco ligeiramente quente, nunca 100% puro. */
    chalk: '#F2F1EA',
    primary: '#FFFFFF',
    secondary: '#A0A0A0',
    surface: '#151515',
    border: '#292929',
};

export const DRAWING_CONFIG = {
    defaultColor: DRAWING_COLORS.chalk,
    defaultWidth: 5,
    minWidth: 3,
    maxWidth: 14,
    defaultTool: 'pen' as const,
};

/** Espessuras disponíveis no seletor do giz. */
export const BRUSH_WIDTHS = [3, 5, 7, 10, 14] as const;

/** Afinação da sensação de giz. */
export const CHALK_CONFIG = {
    /** Pressão no primeiro toque (o giz "entra" mais fino). */
    startPressure: 0.45,
    /** Velocidade (pt/s) a partir da qual o traço fica no mínimo. */
    maxSpeed: 1800,
    /** Quanto a velocidade afina o traço (0 = nada, 1 = muito). */
    thinning: 0.65,
    /** Suavização da pressão entre pontos (0..1, menor = mais suave). */
    pressureSmoothing: 0.3,
    /** Distância mínima entre pontos guardados (pt). */
    minPointDistance: 1.2,
    /** Largura relativa: w = base * (minScale + rangeScale * p). */
    minScale: 0.4,
    rangeScale: 0.9,
    /** Fracção que a borracha apaga em cada passagem (deixa um ligeiro "fantasma"). */
    eraserStrength: 0.9,
    /** Opacidade da textura da ardósia. */
    boardGrainOpacity: 0.045,
};
