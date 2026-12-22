import { View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/session/SessionProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { CalendarDays, GraduationCap, Pencil, Star } from '@/ui/icons';
import { MenuRow } from '@/ui/MenuRow';
import { Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

export default function MeScreen() {
    const { me, signOut } = useSession();
    const name = me?.display_name ?? '';
    return (
        <Screen title="Me" seed={131}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Avatar name={name} url={me?.avatar_url} size={72} />
                <View style={{ flex: 1 }}><Txt v="section">{name}</Txt><Txt color="muted">@{me?.username}</Txt></View>
            </View>
            <View style={{ marginTop: 20 }}>
                <MenuRow icon={Pencil} label="My profile" onPress={() => router.push('/edit-profile')} />
                <MenuRow icon={Star} label="Saved contacts" onPress={() => router.push('/contacts')} />
                <MenuRow icon={GraduationCap} label="Classrooms" onPress={() => router.push('/classrooms')} />
                <MenuRow icon={CalendarDays} label="Calendar" onPress={() => router.push('/calendar')} />
            </View>
            <Txt v="lead" color="muted" style={{ marginTop: 24 }}>Points, streak and rank arrive in M6.</Txt>
            <View style={{ gap: 12, marginTop: 28 }}>
                {__DEV__ && <Button title="Design kit" kind="secondary" onPress={() => router.push('/design-kit')} />}
                <Button title="Sign out" kind="ghost" onPress={() => void signOut()} />
            </View>
        </Screen>
    );
}
