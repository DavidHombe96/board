import {
    BlendMode,
    Canvas,
    Circle,
    createPicture,
    Fill,
    Group,
    ImageShader,
    PaintStyle,
    Path,
    Picture,
    Rect,
    Skia,
    type SkPath,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { CHALK_CONFIG, DRAWING_COLORS } from '../../constants/drawing';
import type { DrawingPoint, DrawingStroke, DrawingTool } from '../../types/drawing';
import {
    buildStrokePath,
    createGrainTile,
    getStrokeStyle,
    nextPressure,
} from '../../utils/drawingUtils';
import { buildHitIndex, hitTestSegment, STROKE_ERASER_RADIUS, type HitEntry } from '../../utils/hitTest';

interface DrawingCanvasProps {
    strokes: DrawingStroke[];
    tool: DrawingTool;
    brushWidth: number;
    onStrokeEnd: (points: DrawingPoint[]) => void;
    /** Borracha de traço: ids dos traços apagados num gesto. */
    onStrokesErase: (ids: string[]) => void;
}

const GRAIN_SIZE = 256;
const ERASER_COLOR = `rgba(0, 0, 0, ${CHALK_CONFIG.eraserStrength})`;

/**
 * Quadro de giz.
 *
 * Sensação:
 * - O traço tem largura variável: mais cheio devagar, mais fino depressa (ou pressão real com stylus).
 * - Todos os traços passam por uma máscara de grão fixa à ardósia, por isso o giz
 *   "agarra" a textura do quadro, como na realidade.
 * - A borracha de área apaga completamente o giz por onde passa, numa só passagem.
 * - A borracha de traço apaga o traço inteiro em que tocar (testado na thread de UI).
 *
 * Desempenho:
 * - O traço activo vive em shared values e é desenhado na thread de UI.
 * - Ao levantar o dedo, o traço vai para o estado React (1 render por traço)
 *   e é gravado numa única SkPicture com os restantes.
 */
export function DrawingCanvas({ strokes, tool, brushWidth, onStrokeEnd, onStrokesErase }: DrawingCanvasProps) {
    const { width, height } = useWindowDimensions();
    const grain = useMemo(() => createGrainTile(GRAIN_SIZE), []);
    const isEraser = tool === 'eraser';
    const isStrokeEraser = tool === 'strokeEraser';

    // ---- Traço activo (thread de UI) ----
    const livePoints = useSharedValue<DrawingPoint[]>([]);
    const liveStrokeId = useSharedValue(0);
    const livePressure = useSharedValue<number>(CHALK_CONFIG.startPressure);
    const liveWidth = useSharedValue(getStrokeStyle(tool, brushWidth).width);
    const liveVariable = useSharedValue(!isEraser);

    // ---- Borracha de traço (thread de UI) ----
    const strokeEraserMode = useSharedValue(isStrokeEraser);
    const hitIndex = useSharedValue<HitEntry[]>([]);
    const hitSkip = useSharedValue<Record<string, boolean>>({});
    const cursorX = useSharedValue(0);
    const cursorY = useSharedValue(0);
    const cursorOpacity = useSharedValue(0);

    useEffect(() => {
        liveWidth.value = getStrokeStyle(tool, brushWidth).width;
        liveVariable.value = tool !== 'eraser';
        strokeEraserMode.value = tool === 'strokeEraser';
    }, [tool, brushWidth, liveWidth, liveVariable, strokeEraserMode]);

    useEffect(() => {
        hitIndex.value = buildHitIndex(strokes);
    }, [strokes, hitIndex]);

    // Traços já tocados neste gesto: escondidos de imediato,
    // removidos do estado (1 passo de undo) quando o dedo levanta.
    const hiddenIds = useRef(new Set<string>());
    const [hiddenVersion, setHiddenVersion] = useState(0);

    const handleStrokesHit = (ids: string[]) => {
        for (const id of ids) hiddenIds.current.add(id);
        setHiddenVersion(v => v + 1);
    };

    const handleStrokeEraseEnd = () => {
        const ids = [...hiddenIds.current];
        hiddenIds.current = new Set();
        setHiddenVersion(v => v + 1);
        if (ids.length > 0) onStrokesErase(ids);
    };

    const eraseAlong = (x0: number, y0: number, x1: number, y1: number) => {
        'worklet';
        const hits = hitTestSegment(hitIndex.value, x0, y0, x1, y1, STROKE_ERASER_RADIUS, hitSkip.value);
        if (hits.length > 0) {
            hitSkip.modify(skip => {
                'worklet';
                for (const id of hits) skip[id] = true;
                return skip;
            });
            scheduleOnRN(handleStrokesHit, hits);
        }
    };

    const livePath = useDerivedValue(() =>
        buildStrokePath(livePoints.value, liveWidth.value, liveVariable.value),
    );

    const pendingClearId = useRef<number | null>(null);
    const handleStrokeEnd = (points: DrawingPoint[], strokeId: number) => {
        pendingClearId.current = strokeId;
        onStrokeEnd(points);
    };

    const pan = usePanGesture({
        minDistance: 0,
        maxPointers: 1,
        onBegin: event => {
            'worklet';
            if (strokeEraserMode.value) {
                hitSkip.value = {};
                cursorX.value = event.x;
                cursorY.value = event.y;
                cursorOpacity.value = 1;
                eraseAlong(event.x, event.y, event.x, event.y);
                return;
            }
            liveStrokeId.value += 1;
            const stylus = event.stylusData?.pressure;
            const p = stylus !== undefined && stylus > 0 && stylus < 1 ? stylus : CHALK_CONFIG.startPressure;
            livePressure.value = p;
            livePoints.value = [{ x: event.x, y: event.y, p }];
        },
        onUpdate: event => {
            'worklet';
            if (strokeEraserMode.value) {
                eraseAlong(cursorX.value, cursorY.value, event.x, event.y);
                cursorX.value = event.x;
                cursorY.value = event.y;
                return;
            }
            const points = livePoints.value;
            const last = points[points.length - 1];
            // Ignora micro-movimentos: menos pontos, traço mais limpo e mais rápido.
            if (last && Math.hypot(event.x - last.x, event.y - last.y) < CHALK_CONFIG.minPointDistance) {
                return;
            }
            const speed = Math.hypot(event.velocityX, event.velocityY);
            const p = nextPressure(livePressure.value, speed, event.stylusData?.pressure);
            livePressure.value = p;
            livePoints.modify(current => {
                'worklet';
                current.push({ x: event.x, y: event.y, p });
                return current;
            }, true);
        },
        onFinalize: () => {
            'worklet';
            if (strokeEraserMode.value) {
                cursorOpacity.value = 0;
                scheduleOnRN(handleStrokeEraseEnd);
                return;
            }
            const points = livePoints.value;
            if (points.length > 0) {
                scheduleOnRN(handleStrokeEnd, points.slice(), liveStrokeId.value);
            }
        },
    });

    // Depois de o traço aparecer na Picture, apaga-o da camada "ao vivo",
    // excepto se o utilizador já começou outro traço entretanto.
    useEffect(() => {
        const id = pendingClearId.current;
        if (id === null) return;
        pendingClearId.current = null;
        scheduleOnUI((committedId: number) => {
            'worklet';
            if (liveStrokeId.value === committedId) livePoints.value = [];
        }, id);
    }, [strokes, liveStrokeId, livePoints]);

    // ---- Traços terminados (uma única Picture) ----
    const pathCache = useRef(new Map<string, SkPath>());
    const paints = useMemo(() => {
        const chalk = Skia.Paint();
        chalk.setAntiAlias(true);
        chalk.setStyle(PaintStyle.Fill);

        const eraser = Skia.Paint();
        eraser.setAntiAlias(true);
        eraser.setStyle(PaintStyle.Fill);
        eraser.setBlendMode(BlendMode.DstOut);
        eraser.setColor(Skia.Color(ERASER_COLOR));
        return { chalk, eraser };
    }, []);

    const picture = useMemo(() => {
        const cache = pathCache.current;
        const alive = new Set<string>();
        const hidden = hiddenIds.current;
        const pic = createPicture(canvas => {
            for (const stroke of strokes) {
                alive.add(stroke.id);
                if (hidden.has(stroke.id)) continue;
                let path = cache.get(stroke.id);
                if (!path) {
                    path = buildStrokePath(stroke.points, stroke.width, stroke.tool !== 'eraser');
                    cache.set(stroke.id, path);
                }
                if (stroke.tool === 'eraser') {
                    canvas.drawPath(path, paints.eraser);
                } else {
                    paints.chalk.setColor(Skia.Color(stroke.color));
                    canvas.drawPath(path, paints.chalk);
                }
            }
        }, { width, height });
        if (cache.size > alive.size * 4 + 50) {
            for (const id of cache.keys()) if (!alive.has(id)) cache.delete(id);
        }
        return pic;
        // hiddenVersion força a reconstrução quando a borracha de traço esconde algo.
    }, [strokes, paints, width, height, hiddenVersion]);

    const grainRect = { x: 0, y: 0, width: GRAIN_SIZE, height: GRAIN_SIZE };

    return (
        <GestureDetector gesture={pan}>
            <View style={styles.container} collapsable={false}>
                <Canvas style={StyleSheet.absoluteFill}>
                    {/* Ardósia */}
                    <Fill color={DRAWING_COLORS.board} />
                    {grain ? (
                        <Rect x={0} y={0} width={width} height={height} opacity={CHALK_CONFIG.boardGrainOpacity}>
                            <ImageShader image={grain} tx="repeat" ty="repeat" fit="none" rect={grainRect} />
                        </Rect>
                    ) : null}

                    {/* Camada do giz: traços + máscara de grão */}
                    <Group layer>
                        <Picture picture={picture} />
                        {isStrokeEraser ? null : (
                        <Path
                            path={livePath}
                            style="fill"
                            color={isEraser ? ERASER_COLOR : getStrokeStyle(tool, brushWidth).color}
                            blendMode={isEraser ? 'dstOut' : 'srcOver'}
                        />
                        )}
                        {grain ? (
                            <Rect x={0} y={0} width={width} height={height} blendMode="dstIn">
                                <ImageShader image={grain} tx="repeat" ty="repeat" fit="none" rect={grainRect} />
                            </Rect>
                        ) : null}
                    </Group>

                    {/* Indicador da borracha de traço */}
                    <Circle
                        cx={cursorX}
                        cy={cursorY}
                        r={STROKE_ERASER_RADIUS}
                        style="stroke"
                        strokeWidth={1.5}
                        color="rgba(242, 241, 234, 0.7)"
                        opacity={cursorOpacity}
                    />
                </Canvas>
            </View>
        </GestureDetector>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: DRAWING_COLORS.board,
    },
});
