import { View } from 'react-native';
import type { Marks as MemberMarks } from '@/api/business';
import { Badge } from '@/ui/Badge';

/** The badges beside a member's name. */
export function Marks({ of, size = 20 }: { of: MemberMarks; size?: number }) {
    return (
        <View style={{ flexDirection: 'row', gap: 4 }}>
            {of.badges.length > 0 && <Badge kind="holder" size={size} />}
            {of.verified && <Badge kind="verified" size={size} />}
            {of.invited && <Badge kind="invited" size={size} />}
        </View>
    );
}

export const invitedText = (by: string | null) => (by ? `Invited by ${by}` : 'Invited to PowerBase');
