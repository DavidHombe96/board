import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DrawingCanvas } from '../components/canvas/DrawingCanvas';
import { DRAWING_COLORS } from '../constants/drawing';
import { useDrawing } from '../hooks/useDrawing';

export default function BoardScreen() {
    const drawing = useDrawing();

    return (
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <StatusBar style="light" />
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
