import { Head } from '@inertiajs/react';
import AuthCredentialsToggle from '@/components/auth-credentials-card';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    return (
        <>
            <Head title="Register" />
            <AuthCredentialsToggle
                defaultTab="register"
                passwordRules={passwordRules}
            />
        </>
    );
}

Register.layout = {
    title: 'Create an account',
    description: 'Sign up to start booking vehicles or switch to log in.',
};
