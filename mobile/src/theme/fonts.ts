import { ArchivoNarrow_600SemiBold } from '@expo-google-fonts/archivo-narrow/600SemiBold';
import { BodoniModa_500Medium } from '@expo-google-fonts/bodoni-moda/500Medium';
import { BodoniModa_600SemiBold } from '@expo-google-fonts/bodoni-moda/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_400Regular_Italic } from '@expo-google-fonts/inter/400Regular_Italic';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_600SemiBold_Italic } from '@expo-google-fonts/inter/600SemiBold_Italic';

/** Imported one weight at a time, so unused weights stay out of the app. */
export const FONT_FILES = {
    ArchivoNarrow_600SemiBold,
    BodoniModa_500Medium,
    BodoniModa_600SemiBold,
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_600SemiBold_Italic,
};

export const FONT = {
    display: 'BodoniModa_500Medium',
    displayBold: 'BodoniModa_600SemiBold',
    body: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    bold: 'Inter_600SemiBold',
    italic: 'Inter_400Regular_Italic',
    boldItalic: 'Inter_600SemiBold_Italic',
    button: 'ArchivoNarrow_600SemiBold',
} as const;
