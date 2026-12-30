import { Form } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { store as loginStore } from '@/routes/login';
import { request as passwordRequest } from '@/routes/password';
import { store as registerStore } from '@/routes/register';

export default function AuthCredentialsToggle({
    defaultTab = 'login',
    status,
    canResetPassword = true,
    passwordRules = '',
}: {
    defaultTab?: 'login' | 'register';
    status?: string;
    canResetPassword?: boolean;
    passwordRules?: string;
}) {
    const [tab, setTab] = useState<'login' | 'register'>(defaultTab);
    const isLogin = tab === 'login';

    return (
        <div className="flex flex-col gap-5">
            {/* Sliding pill toggle */}
            <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative grid h-10 w-full grid-cols-2 rounded-lg bg-muted p-1"
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        'pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-background shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                        isLogin ? 'translate-x-0' : 'translate-x-full',
                    )}
                />
                <button
                    type="button"
                    role="tab"
                    aria-selected={isLogin}
                    onClick={() => setTab('login')}
                    className={cn(
                        'relative z-10 rounded-md text-sm font-medium transition-colors duration-200',
                        isLogin
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    Log in
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={!isLogin}
                    onClick={() => setTab('register')}
                    className={cn(
                        'relative z-10 rounded-md text-sm font-medium transition-colors duration-200',
                        !isLogin
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    Sign up
                </button>
            </div>

            {/* Smooth cross-fade & slide panels */}
            <div className="relative overflow-hidden">
                <div
                    key={tab}
                    className={cn(
                        'animate-in duration-300 ease-out fade-in-0',
                        isLogin
                            ? 'slide-in-from-left-3'
                            : 'slide-in-from-right-3',
                    )}
                >
                    {isLogin ? (
                        <div className="space-y-4">
                            {status && (
                                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                    {status}
                                </div>
                            )}

                            <Form
                                {...loginStore.form()}
                                resetOnSuccess={['password']}
                                className="flex flex-col gap-4"
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="login-email">
                                                Email address
                                            </Label>
                                            <Input
                                                id="login-email"
                                                type="email"
                                                name="email"
                                                required
                                                autoFocus
                                                tabIndex={1}
                                                autoComplete="email"
                                                placeholder="email@example.com"
                                            />
                                            <InputError
                                                message={errors.email}
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <div className="flex items-center">
                                                <Label htmlFor="login-password">
                                                    Password
                                                </Label>
                                                {canResetPassword && (
                                                    <TextLink
                                                        href={passwordRequest()}
                                                        className="ml-auto text-xs"
                                                        tabIndex={5}
                                                    >
                                                        Forgot password?
                                                    </TextLink>
                                                )}
                                            </div>
                                            <PasswordInput
                                                id="login-password"
                                                name="password"
                                                required
                                                tabIndex={2}
                                                autoComplete="current-password"
                                                placeholder="Password"
                                            />
                                            <InputError
                                                message={errors.password}
                                            />
                                        </div>

                                        <div className="flex items-center space-x-2.5 pt-0.5">
                                            <Checkbox
                                                id="remember"
                                                name="remember"
                                                tabIndex={3}
                                            />
                                            <Label
                                                htmlFor="remember"
                                                className="text-sm font-normal"
                                            >
                                                Remember me
                                            </Label>
                                        </div>

                                        <Button
                                            type="submit"
                                            className="mt-2 w-full"
                                            tabIndex={4}
                                            disabled={processing}
                                            data-test="login-button"
                                        >
                                            {processing && <Spinner />}
                                            Log in
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </div>
                    ) : (
                        <Form
                            {...registerStore.form()}
                            resetOnSuccess={[
                                'password',
                                'password_confirmation',
                            ]}
                            disableWhileProcessing
                            className="flex flex-col gap-3.5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reg-name">
                                            Full name
                                        </Label>
                                        <Input
                                            id="reg-name"
                                            type="text"
                                            required
                                            autoFocus
                                            tabIndex={1}
                                            autoComplete="name"
                                            name="name"
                                            placeholder="Juan Dela Cruz"
                                        />
                                        <InputError message={errors.name} />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reg-email">
                                            Email address
                                        </Label>
                                        <Input
                                            id="reg-email"
                                            type="email"
                                            required
                                            tabIndex={2}
                                            autoComplete="email"
                                            name="email"
                                            placeholder="email@example.com"
                                        />
                                        <InputError message={errors.email} />
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="reg-phone">
                                                Phone
                                            </Label>
                                            <Input
                                                id="reg-phone"
                                                type="tel"
                                                required
                                                tabIndex={3}
                                                autoComplete="tel"
                                                name="phone"
                                                placeholder="0912 345 6789"
                                            />
                                            <InputError
                                                message={errors.phone}
                                            />
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="reg-dob">
                                                Date of birth
                                            </Label>
                                            <Input
                                                id="reg-dob"
                                                type="date"
                                                required
                                                tabIndex={4}
                                                autoComplete="bday"
                                                name="date_of_birth"
                                            />
                                            <InputError
                                                message={errors.date_of_birth}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reg-password">
                                            Password
                                        </Label>
                                        <PasswordInput
                                            id="reg-password"
                                            required
                                            tabIndex={5}
                                            autoComplete="new-password"
                                            name="password"
                                            placeholder="Password"
                                            passwordrules={
                                                passwordRules || undefined
                                            }
                                        />
                                        <InputError message={errors.password} />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="reg-password-confirm">
                                            Confirm password
                                        </Label>
                                        <PasswordInput
                                            id="reg-password-confirm"
                                            required
                                            tabIndex={6}
                                            autoComplete="new-password"
                                            name="password_confirmation"
                                            placeholder="Confirm password"
                                            passwordrules={
                                                passwordRules || undefined
                                            }
                                        />
                                        <InputError
                                            message={
                                                errors.password_confirmation
                                            }
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        className="mt-2 w-full"
                                        tabIndex={7}
                                        disabled={processing}
                                        data-test="register-user-button"
                                    >
                                        {processing && <Spinner />}
                                        Create account
                                    </Button>
                                </>
                            )}
                        </Form>
                    )}
                </div>
            </div>
        </div>
    );
}
