import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DrawingCanvas } from '../components/canvas/DrawingCanvas';
import { Toolbar } from '../components/toolbar/Toolbar';
import { DRAWING_COLORS } from '../constants/drawing';
import { useDrawing } from '../hooks/useDrawing';

export default function BoardScreen() {
    const drawing = useDrawing();

    return (
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <StatusBar style="light" />
            <Toolbar
                tool={drawing.tool}
                brushWidth={drawing.brushWidth}
                canUndo={drawing.canUndo}
                canRedo={drawing.canRedo}
                canClear={drawing.canClear}
                onToolChange={drawing.changeTool}
                onBrushWidthChange={drawing.changeBrushWidth}
                onUndo={drawing.undo}
                onRedo={drawing.redo}
                onClear={drawing.clearCanvas}
            />
            <DrawingCanvas
                strokes={drawing.strokes}
                currentStroke={drawing.currentStroke}
                onStrokeStart={drawing.startStroke}
                onStrokeMove={drawing.addPoint}
                onStrokeEnd={drawing.finishStroke}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: DRAWING_COLORS.background,
    },
});
