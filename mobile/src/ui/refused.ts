import { Alert } from 'react-native';
import { sayError } from '@/api/errors';

/**
 * For a tap that already shows its result, such as a reaction or a follow. A
 * lost connection only takes it back; a refusal, such as an hourly limit, is told.
 */
export function tellRefusal(error: unknown): void {
    const reason = sayError(error, '');
    if (reason) Alert.alert('That did not work', reason);
}
