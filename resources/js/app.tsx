import { createInertiaApp, router } from '@inertiajs/react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import PublicCatalogLayout from '@/layouts/public-catalog-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

router.on('error', (event) => {
    const errors = event.detail.errors;
    const firstMessage = Object.values(errors)[0];

    if (firstMessage) {
        toast.error(firstMessage);
    }
});

router.on('httpException', (event) => {
    const status = event.detail.response.status;

    if (status === 413) {
        event.preventDefault();
        toast.error(
            'The uploaded file is too large for the server. Please choose a smaller file.',
        );
    } else if (status >= 500) {
        event.preventDefault();
        toast.error(
            'A server error occurred while submitting. Please try again.',
        );
    }
});

router.on('networkError', () => {
    toast.error('Network error. Please check your connection and try again.');
});

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
                return null;
            case name === 'vehicles/index' || name === 'vehicles/show':
                return PublicCatalogLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
