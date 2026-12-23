import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** How much of the screen the open keyboard covers; 0 when it is closed. */
export function useKeyboardHeight(): number {
    const [height, setHeight] = useState(0);
    useEffect(() => {
        // Only iOS says so before the keyboard moves.
        const [show, hide] = Platform.OS === 'ios' ? ['keyboardWillShow', 'keyboardWillHide'] as const : ['keyboardDidShow', 'keyboardDidHide'] as const;
        const shown = Keyboard.addListener(show, event => setHeight(event.endCoordinates.height));
        const hidden = Keyboard.addListener(hide, () => setHeight(0));
        return () => { shown.remove(); hidden.remove(); };
    }, []);
    return height;
}
