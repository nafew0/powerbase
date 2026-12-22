import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { JoinedSheet } from '@/features/join/JoinedSheet';
import { HorizonTabBar, TABS } from '@/ui/HorizonTabBar';

export default function TabsLayout() {
    const path = usePathname();
    const active = Math.max(0, TABS.findIndex(tab => tab.href !== '/' && path.startsWith(tab.href)));
    return (
        <Tabs>
            <TabSlot />
            {/* Declares the routes. The horizon below is what people see. */}
            <TabList style={{ display: 'none' }}>
                {TABS.map(tab => <TabTrigger key={tab.name} name={tab.name} href={tab.href} />)}
            </TabList>
            <HorizonTabBar active={active} />
            <JoinedSheet />
        </Tabs>
    );
}
