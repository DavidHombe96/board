import {
    Canvas,
    createPicture,
    PaintStyle,
    Path,
    Picture,
    Skia,
    StrokeCap,
    StrokeJoin,
    type SkPath,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { DRAWING_COLORS } from '../../constants/drawing';
import type { DrawingPoint, DrawingStroke, DrawingTool } from '../../types/drawing';
import { getStrokeStyle, pointsToPath } from '../../utils/drawingUtils';

interface DrawingCanvasProps {
    strokes: DrawingStroke[];
    tool: DrawingTool;
    brushWidth: number;
    onStrokeEnd: (points: DrawingPoint[]) => void;
}

/**
 * Desempenho:
 * - O traço que está a ser desenhado vive num shared value do Reanimated.
 *   Os pontos são acrescentados e o caminho é desenhado na thread de UI,
 *   sem passar pelo React. Assim o traço acompanha o dedo frame a frame.
 * - Só quando o dedo levanta é que o traço vai para o estado React (1 render por traço).
 * - Os traços terminados são gravados numa única SkPicture, desenhada de uma vez.
 */
export function DrawingCanvas({ strokes, tool, brushWidth, onStrokeEnd }: DrawingCanvasProps) {
    const { width, height } = useWindowDimensions();

    // ---- Traço activo (thread de UI) ----
    const livePoints = useSharedValue<DrawingPoint[]>([]);
    const liveStrokeId = useSharedValue(0);
    const livePath = useDerivedValue(() => pointsToPath(livePoints.value));
    const liveStyle = getStrokeStyle(tool, brushWidth);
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
            livePoints.value = [{ x: event.x, y: event.y }];
        },
        onUpdate: event => {
            'worklet';
            livePoints.modify(points => {
                'worklet';
                points.push({ x: event.x, y: event.y });
                return points;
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

    // Depois de o traço aparecer na Picture, apaga-o da camada "ao vivo".
    // Só apaga se o utilizador ainda não começou outro traço entretanto.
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
    const paint = useMemo(() => {
        const p = Skia.Paint();
        p.setAntiAlias(true);
        p.setStyle(PaintStyle.Stroke);
        p.setStrokeCap(StrokeCap.Round);
        p.setStrokeJoin(StrokeJoin.Round);
        return p;
    }, []);

    const picture = useMemo(() => {
        const cache = pathCache.current;
        const alive = new Set<string>();
        const pic = createPicture(canvas => {
            for (const stroke of strokes) {
                alive.add(stroke.id);
                let path = cache.get(stroke.id);
                if (!path) {
                    path = pointsToPath(stroke.points);
                    cache.set(stroke.id, path);
                }
                paint.setColor(Skia.Color(stroke.color));
                paint.setStrokeWidth(stroke.width);
                canvas.drawPath(path, paint);
            }
        }, { width, height });
        // Limpa do cache traços que já não existem em lado nenhum.
        if (cache.size > alive.size * 4 + 50) {
            for (const id of cache.keys()) if (!alive.has(id)) cache.delete(id);
        }
        return pic;
    }, [strokes, paint, width, height]);

    return (
        <GestureDetector gesture={pan}>
            <View style={styles.container} collapsable={false}>
                <Canvas style={StyleSheet.absoluteFill}>
                    <Picture picture={picture} />
                    <Path
                        path={livePath}
                        color={liveStyle.color}
                        style="stroke"
                        strokeWidth={liveStyle.width}
                        strokeCap="round"
                        strokeJoin="round"
                    />
                </Canvas>
            </View>
        </GestureDetector>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: DRAWING_COLORS.background,
    },
});
