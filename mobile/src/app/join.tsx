import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { joinSource } from '@/api/join';
import { ApplicationForm } from '@/features/join/ApplicationForm';
import { EmailCode } from '@/features/join/EmailCode';
import { Waiting } from '@/features/join/Waiting';
import { useSession } from '@/session/SessionProvider';

/** /join, also the address inside every QR code (?src=…). */
export default function Join() {
    const { access } = useSession();
    const { src } = useLocalSearchParams<{ src?: string }>();
    useEffect(() => {
        if (typeof src === 'string' && src.trim()) void joinSource.save(src);
    }, [src]);
    if (access === 'signedOut') return <EmailCode joining onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} />;
    if (access === 'waiting' || access === 'declined') return <Waiting declined={access === 'declined'} />;
    return <ApplicationForm invited={access === 'welcome'} />;
}
