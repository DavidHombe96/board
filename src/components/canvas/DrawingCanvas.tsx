import { Canvas, Path, type SkPath } from '@shopify/react-native-skia';
import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { DRAWING_COLORS } from '../../constants/drawing';
import type { DrawingPoint, DrawingStroke } from '../../types/drawing';
import { pointsToPath } from '../../utils/drawingUtils';

interface DrawingCanvasProps {
    strokes: DrawingStroke[];
    currentStroke: DrawingStroke | null;
    onStrokeStart: (point: DrawingPoint) => void;
    onStrokeMove: (point: DrawingPoint) => void;
    onStrokeEnd: () => void;
}

function StrokePath({ stroke, path }: { stroke: DrawingStroke; path: SkPath }) {
    return (
        <Path
            path={path}
            color={stroke.color}
            style="stroke"
            strokeWidth={stroke.width}
            strokeCap="round"
            strokeJoin="round"
        />
    );
}

export function DrawingCanvas({
    strokes,
    currentStroke,
    onStrokeStart,
    onStrokeMove,
    onStrokeEnd,
}: DrawingCanvasProps) {
    // Os traços terminados são imutáveis: guardamos o caminho Skia de cada um
    // para não o recalcular sempre que o utilizador desenha algo novo.
    const pathCache = useRef(new Map<string, SkPath>());

    const finishedPaths = useMemo(() => {
        const cache = pathCache.current;
        const alive = new Set<string>();
        const result = strokes.map(stroke => {
            alive.add(stroke.id);
            let path = cache.get(stroke.id);
            if (!path) {
                path = pointsToPath(stroke.points);
                cache.set(stroke.id, path);
            }
            return { stroke, path };
        });
        // Remove do cache traços que já não existem (limpar sem histórico, etc.).
        if (cache.size > alive.size * 4 + 50) {
            for (const id of cache.keys()) if (!alive.has(id)) cache.delete(id);
        }
        return result;
    }, [strokes]);

    const currentPath = useMemo(
        () => (currentStroke ? pointsToPath(currentStroke.points) : null),
        [currentStroke],
    );

    const pan = usePanGesture({
        disableReanimated: true,
        runOnJS: true,
        minDistance: 0,
        maxPointers: 1,
        onBegin: event => onStrokeStart({ x: event.x, y: event.y }),
        onUpdate: event => onStrokeMove({ x: event.x, y: event.y }),
        onFinalize: () => onStrokeEnd(),
    });

    return (
        <GestureDetector gesture={pan}>
            <View style={styles.container} collapsable={false}>
                <Canvas style={StyleSheet.absoluteFill}>
                    {finishedPaths.map(({ stroke, path }) => (
                        <StrokePath key={stroke.id} stroke={stroke} path={path} />
                    ))}
                    {currentStroke && currentPath ? (
                        <StrokePath stroke={currentStroke} path={currentPath} />
                    ) : null}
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
