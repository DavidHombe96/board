import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { Pressable, StyleSheet, View } from 'react-native';

import { DRAWING_COLORS } from '../../constants/drawing';

/** Ícones desenhados numa grelha de 24×24 (traço, sem preenchimento). */
export const ICONS = {
    pen: 'M4 20 L4.5 16 L16 4.5 L19.5 8 L8 19.5 Z M13.5 7 L17 10.5',
    eraser: 'M9 20 L4.5 15.5 L14 6 L19.5 11.5 L11 20 Z M9.5 10.5 L15 16 M11 20 L20 20',
    undo: 'M9 14 L4 9 L9 4 M4 9 L14.5 9 A5.5 5.5 0 0 1 14.5 20 L11 20',
    redo: 'M15 14 L20 9 L15 4 M20 9 L9.5 9 A5.5 5.5 0 0 0 9.5 20 L13 20',
    // Traço ondulado com um "x": apaga o traço inteiro.
    strokeEraser: 'M3 13 C6 6 9 6 11 11 C12.5 14.5 14 15 16 12 M14.5 15.5 L20.5 21.5 M20.5 15.5 L14.5 21.5',
    trash: 'M4 7 L20 7 M9.5 3.5 L14.5 3.5 M6 7 L7 20 L17 20 L18 7 M10 11 L10 16 M14 11 L14 16',
} as const;

export type IconName = keyof typeof ICONS;

const ICON_PATHS = Object.fromEntries(
    Object.entries(ICONS).map(([name, svg]) => [name, Skia.Path.MakeFromSVGString(svg)]),
) as Record<IconName, ReturnType<typeof Skia.Path.MakeFromSVGString>>;

const ICON_SIZE = 22;

interface ToolButtonProps {
    icon: IconName;
    onPress: () => void;
    active?: boolean;
    disabled?: boolean;
    accessibilityLabel: string;
}

export function ToolButton({ icon, onPress, active, disabled, accessibilityLabel }: ToolButtonProps) {
    const path = ICON_PATHS[icon];
    const color = disabled ? DRAWING_COLORS.border : DRAWING_COLORS.primary;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ selected: active, disabled }}
            hitSlop={6}
            style={({ pressed }) => [
                styles.button,
                active && styles.active,
                pressed && !disabled && styles.pressed,
            ]}
        >
            <View pointerEvents="none">
                <Canvas style={styles.icon}>
                    {path ? (
                        <Group transform={[{ scale: ICON_SIZE / 24 }]}>
                            <Path
                                path={path}
                                style="stroke"
                                strokeWidth={1.8}
                                strokeCap="round"
                                strokeJoin="round"
                                color={color}
                            />
                        </Group>
                    ) : null}
                </Canvas>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    active: {
        backgroundColor: DRAWING_COLORS.border,
    },
    pressed: {
        opacity: 0.6,
    },
    icon: {
        width: ICON_SIZE,
        height: ICON_SIZE,
    },
});
