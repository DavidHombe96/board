import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BRUSH_WIDTHS, DRAWING_COLORS, DRAWING_CONFIG } from '../../constants/drawing';
import type { DrawingTool } from '../../types/drawing';
import { ToolButton } from './ToolButton';

interface ToolbarProps {
    tool: DrawingTool;
    brushWidth: number;
    canUndo: boolean;
    canRedo: boolean;
    canClear: boolean;
    onToolChange: (tool: DrawingTool) => void;
    onBrushWidthChange: (width: number) => void;
    onUndo: () => void;
    onRedo: () => void;
    onClear: () => void;
}

/** Ponto branco cujo tamanho mostra a espessura do marcador. */
function WidthDot({ width, selected }: { width: number; selected?: boolean }) {
    const size = 6 + (width / DRAWING_CONFIG.maxWidth) * 16;
    return (
        <View style={[styles.widthRing, selected && styles.widthRingSelected]}>
            <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }]} />
        </View>
    );
}

export function Toolbar({
    tool,
    brushWidth,
    canUndo,
    canRedo,
    canClear,
    onToolChange,
    onBrushWidthChange,
    onUndo,
    onRedo,
    onClear,
}: ToolbarProps) {
    const [showWidths, setShowWidths] = useState(false);

    return (
        <View>
            <View style={styles.bar}>
                <View style={styles.group}>
                    <Pressable
                        onPress={() => setShowWidths(open => !open)}
                        accessibilityRole="button"
                        accessibilityLabel="Espessura do marcador"
                        hitSlop={6}
                    >
                        <WidthDot width={brushWidth} selected={showWidths} />
                    </Pressable>
                    <ToolButton
                        icon="pen"
                        accessibilityLabel="Marcador"
                        active={tool === 'pen'}
                        onPress={() => onToolChange('pen')}
                    />
                    <ToolButton
                        icon="eraser"
                        accessibilityLabel="Borracha"
                        active={tool === 'eraser'}
                        onPress={() => onToolChange('eraser')}
                    />
                </View>

                <View style={styles.group}>
                    <ToolButton icon="undo" accessibilityLabel="Desfazer" disabled={!canUndo} onPress={onUndo} />
                    <ToolButton icon="redo" accessibilityLabel="Refazer" disabled={!canRedo} onPress={onRedo} />
                    <ToolButton icon="trash" accessibilityLabel="Limpar quadro" disabled={!canClear} onPress={onClear} />
                </View>
            </View>

            {showWidths ? (
                <View style={styles.widthPicker}>
                    {BRUSH_WIDTHS.map(width => (
                        <Pressable
                            key={width}
                            accessibilityRole="button"
                            accessibilityLabel={`Espessura ${width}`}
                            onPress={() => {
                                onBrushWidthChange(width);
                                setShowWidths(false);
                            }}
                        >
                            <WidthDot width={width} selected={width === brushWidth} />
                        </Pressable>
                    ))}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: DRAWING_COLORS.background,
    },
    group: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    widthRing: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    widthRingSelected: {
        backgroundColor: DRAWING_COLORS.border,
    },
    dot: {
        backgroundColor: DRAWING_COLORS.primary,
    },
    widthPicker: {
        position: 'absolute',
        top: 56,
        left: 12,
        zIndex: 10,
        flexDirection: 'row',
        gap: 4,
        padding: 6,
        borderRadius: 24,
        backgroundColor: DRAWING_COLORS.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: DRAWING_COLORS.border,
    },
});
