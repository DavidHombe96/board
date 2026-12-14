import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BRUSH_WIDTHS, DRAWING_COLORS, DRAWING_CONFIG } from '../../constants/drawing';
import type { DrawingTool } from '../../types/drawing';
import { ToolButton, type IconName } from './ToolButton';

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

type EraserMode = Extract<DrawingTool, 'eraser' | 'strokeEraser'>;
type Menu = 'none' | 'width' | 'eraser';

const ERASER_OPTIONS: { mode: EraserMode; icon: IconName; label: string; hint: string }[] = [
    { mode: 'eraser', icon: 'eraser', label: 'Apagar área', hint: 'Apaga por onde passas' },
    { mode: 'strokeEraser', icon: 'strokeEraser', label: 'Apagar traço', hint: 'Apaga o traço inteiro' },
];

/** Ponto branco cujo tamanho mostra a espessura do giz. */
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
    const [menu, setMenu] = useState<Menu>('none');
    // Último modo de borracha usado: é o que fica activo ao tocar na borracha.
    const [eraserMode, setEraserMode] = useState<EraserMode>('eraser');

    const isEraserActive = tool === 'eraser' || tool === 'strokeEraser';
    const eraserIcon: IconName = eraserMode === 'strokeEraser' ? 'strokeEraser' : 'eraser';

    const toggleMenu = (next: Menu) => setMenu(current => (current === next ? 'none' : next));

    const handleEraserPress = () => {
        if (!isEraserActive) {
            onToolChange(eraserMode);
        }
        // Abre (ou fecha) o seletor de modo para que as duas opções estejam sempre à vista.
        toggleMenu('eraser');
    };

    const selectEraserMode = (mode: EraserMode) => {
        setEraserMode(mode);
        onToolChange(mode);
        setMenu('none');
    };

    return (
        <View style={styles.wrapper}>
            <View style={styles.bar}>
                <View style={styles.group}>
                    <Pressable
                        onPress={() => toggleMenu('width')}
                        accessibilityRole="button"
                        accessibilityLabel="Espessura do giz"
                        hitSlop={6}
                    >
                        <WidthDot width={brushWidth} selected={menu === 'width'} />
                    </Pressable>
                    <ToolButton
                        icon="pen"
                        accessibilityLabel="Giz"
                        active={tool === 'pen'}
                        onPress={() => {
                            onToolChange('pen');
                            setMenu('none');
                        }}
                    />
                    <ToolButton
                        icon={eraserIcon}
                        accessibilityLabel={eraserMode === 'strokeEraser' ? 'Borracha de traço' : 'Borracha de área'}
                        active={isEraserActive}
                        onPress={handleEraserPress}
                    />
                </View>

                <View style={styles.group}>
                    <ToolButton icon="undo" accessibilityLabel="Desfazer" disabled={!canUndo} onPress={onUndo} />
                    <ToolButton icon="redo" accessibilityLabel="Refazer" disabled={!canRedo} onPress={onRedo} />
                    <ToolButton icon="trash" accessibilityLabel="Limpar quadro" disabled={!canClear} onPress={onClear} />
                </View>
            </View>

            {menu === 'width' ? (
                <View style={[styles.popover, styles.widthPicker]}>
                    {BRUSH_WIDTHS.map(width => (
                        <Pressable
                            key={width}
                            accessibilityRole="button"
                            accessibilityLabel={`Espessura ${width}`}
                            onPress={() => {
                                onBrushWidthChange(width);
                                setMenu('none');
                            }}
                        >
                            <WidthDot width={width} selected={width === brushWidth} />
                        </Pressable>
                    ))}
                </View>
            ) : null}

            {menu === 'eraser' ? (
                <View style={[styles.popover, styles.eraserPicker]}>
                    {ERASER_OPTIONS.map(option => {
                        const selected = tool === option.mode;
                        return (
                            <Pressable
                                key={option.mode}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                accessibilityLabel={option.label}
                                onPress={() => selectEraserMode(option.mode)}
                                style={({ pressed }) => [
                                    styles.option,
                                    selected && styles.optionSelected,
                                    pressed && styles.optionPressed,
                                ]}
                            >
                                <View pointerEvents="none">
                                    <ToolButton
                                        icon={option.icon}
                                        accessibilityLabel={option.label}
                                        onPress={() => selectEraserMode(option.mode)}
                                    />
                                </View>
                                <View>
                                    <Text style={styles.optionLabel}>{option.label}</Text>
                                    <Text style={styles.optionHint}>{option.hint}</Text>
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        zIndex: 10,
    },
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
    popover: {
        position: 'absolute',
        top: 56,
        zIndex: 10,
        backgroundColor: DRAWING_COLORS.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: DRAWING_COLORS.border,
    },
    widthPicker: {
        left: 12,
        flexDirection: 'row',
        gap: 4,
        padding: 6,
        borderRadius: 24,
    },
    eraserPicker: {
        // Alinhado com o botão da borracha (3.º botão: 12 + 2 × (40 + 6)).
        left: 104,
        padding: 6,
        borderRadius: 16,
        gap: 2,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingRight: 16,
        borderRadius: 12,
    },
    optionSelected: {
        backgroundColor: DRAWING_COLORS.border,
    },
    optionPressed: {
        opacity: 0.6,
    },
    optionLabel: {
        color: DRAWING_COLORS.primary,
        fontSize: 15,
        fontWeight: '600',
    },
    optionHint: {
        color: DRAWING_COLORS.secondary,
        fontSize: 12,
        marginTop: 1,
    },
});
