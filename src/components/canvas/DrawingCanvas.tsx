import {
    BlendMode,
    Canvas,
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
import { useEffect, useMemo, useRef } from 'react';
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

interface DrawingCanvasProps {
    strokes: DrawingStroke[];
    tool: DrawingTool;
    brushWidth: number;
    onStrokeEnd: (points: DrawingPoint[]) => void;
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
 * - A borracha apaga 90% em cada passagem, deixando o leve fantasma de um quadro apagado.
 *
 * Desempenho:
 * - O traço activo vive em shared values e é desenhado na thread de UI.
 * - Ao levantar o dedo, o traço vai para o estado React (1 render por traço)
 *   e é gravado numa única SkPicture com os restantes.
 */
export function DrawingCanvas({ strokes, tool, brushWidth, onStrokeEnd }: DrawingCanvasProps) {
    const { width, height } = useWindowDimensions();
    const grain = useMemo(() => createGrainTile(GRAIN_SIZE), []);
    const isEraser = tool === 'eraser';

    // ---- Traço activo (thread de UI) ----
    const livePoints = useSharedValue<DrawingPoint[]>([]);
    const liveStrokeId = useSharedValue(0);
    const livePressure = useSharedValue<number>(CHALK_CONFIG.startPressure);
    const liveWidth = useSharedValue(getStrokeStyle(tool, brushWidth).width);
    const liveVariable = useSharedValue(!isEraser);

    useEffect(() => {
        liveWidth.value = getStrokeStyle(tool, brushWidth).width;
        liveVariable.value = tool !== 'eraser';
    }, [tool, brushWidth, liveWidth, liveVariable]);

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
            liveStrokeId.value += 1;
            const stylus = event.stylusData?.pressure;
            const p = stylus !== undefined && stylus > 0 && stylus < 1 ? stylus : CHALK_CONFIG.startPressure;
            livePressure.value = p;
            livePoints.value = [{ x: event.x, y: event.y, p }];
        },
        onUpdate: event => {
            'worklet';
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
        const pic = createPicture(canvas => {
            for (const stroke of strokes) {
                alive.add(stroke.id);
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
    }, [strokes, paints, width, height]);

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
                        <Path
                            path={livePath}
                            style="fill"
                            color={isEraser ? ERASER_COLOR : getStrokeStyle(tool, brushWidth).color}
                            blendMode={isEraser ? 'dstOut' : 'srcOver'}
                        />
                        {grain ? (
                            <Rect x={0} y={0} width={width} height={height} blendMode="dstIn">
                                <ImageShader image={grain} tx="repeat" ty="repeat" fit="none" rect={grainRect} />
                            </Rect>
                        ) : null}
                    </Group>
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
