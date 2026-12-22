import { router } from 'expo-router';
import { EmailCode } from '@/features/join/EmailCode';

export default function SignIn() {
    return <EmailCode joining={false} onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} />;
}
