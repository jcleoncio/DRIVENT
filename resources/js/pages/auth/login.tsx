import { Head } from '@inertiajs/react';
import AuthCredentialsToggle from '@/components/auth-credentials-card';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Log in" />
            <AuthCredentialsToggle
                defaultTab="login"
                status={status}
                canResetPassword={canResetPassword}
            />
        </>
    );
}

Login.layout = {
    title: 'Welcome back',
    description: 'Sign in to your account or create a new customer profile.',
};
